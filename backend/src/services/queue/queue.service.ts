import { Queue, Worker, Job } from 'bullmq'
import Redis from 'ioredis'
import { env } from '../../config/env.js'
import { prisma } from '../../lib/prisma.js'
import { emitWorkspaceEvent } from '../socket/socket.service.js'
import { mcpService } from '../mcp/mcpClient.service.js'

let workflowQueue: Queue | null = null
let redisAvailable = false

try {
  const connection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableOfflineQueue: false,
    retryStrategy: () => null, // Don't hang if Redis is not running
  })

  connection.on('connect', () => {
    redisAvailable = true
    console.log('✅ Connected to Redis successfully.')
  })

  connection.on('error', (err) => {
    // Graceful fallback if Redis isn't running locally
    redisAvailable = false
  })

  workflowQueue = new Queue('workflow-executions', { connection })

  // Initialize BullMQ Worker
  const worker = new Worker(
    'workflow-executions',
    async (job: Job) => {
      return await executeWorkflowJob(job.data)
    },
    { connection }
  )

  worker.on('completed', (job) => {
    console.log(`Job ${job.id} completed.`)
  })

  worker.on('failed', (job, err) => {
    console.error(`Job ${job?.id} failed:`, err)
  })
} catch (e) {
  redisAvailable = false
}

/**
 * Executes a multi-step workflow run
 */
export async function executeWorkflowJob(data: {
  runId: string
  workflowId: string
  workspaceId: string
  definition: any
}) {
  const { runId, workflowId, workspaceId, definition } = data
  const logs: any[] = []

  try {
    await prisma.workflowRun.update({
      where: { id: runId },
      data: { status: 'RUNNING' },
    })

    emitWorkspaceEvent(workspaceId, 'workflow_run_updated', {
      runId,
      status: 'RUNNING',
    })

    const steps = definition.steps || []
    let previousStepResult: any = null

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i]
      const stepStart = Date.now()

      logs.push({
        stepIndex: i,
        name: step.name,
        tool: step.tool,
        status: 'RUNNING',
        timestamp: new Date(),
      })

      // Interpolate arguments if referencing previous step
      let args = { ...step.arguments }
      if (step.passPreviousResult && previousStepResult) {
        args = { ...args, previousContext: previousStepResult }
      }

      const toolResult = await mcpService.executeTool(workspaceId, step.tool, args)
      previousStepResult = toolResult

      logs[i].status = toolResult.isError ? 'FAILED' : 'COMPLETED'
      logs[i].durationMs = Date.now() - stepStart
      logs[i].output = toolResult

      if (toolResult.isError && !step.continueOnError) {
        throw new Error(`Step '${step.name}' failed: ${toolResult.content[0]?.text}`)
      }
    }

    const completed = await prisma.workflowRun.update({
      where: { id: runId },
      data: {
        status: 'COMPLETED',
        logs: logs as any,
        output: previousStepResult as any,
        completedAt: new Date(),
      },
    })

    emitWorkspaceEvent(workspaceId, 'workflow_run_updated', {
      runId,
      status: 'COMPLETED',
      result: previousStepResult,
    })

    return completed
  } catch (err: any) {
    const failed = await prisma.workflowRun.update({
      where: { id: runId },
      data: {
        status: 'FAILED',
        logs: logs as any,
        output: { error: err.message },
        completedAt: new Date(),
      },
    })

    emitWorkspaceEvent(workspaceId, 'workflow_run_updated', {
      runId,
      status: 'FAILED',
      error: err.message,
    })

    return failed
  }
}

/**
 * Enqueue a workflow run via BullMQ or immediate async fallback
 */
export async function enqueueWorkflowRun(payload: {
  runId: string
  workflowId: string
  workspaceId: string
  definition: any
}) {
  if (redisAvailable && workflowQueue) {
    await workflowQueue.add('execute-workflow', payload, {
      attempts: 2,
      backoff: { type: 'exponential', delay: 2000 },
    })
  } else {
    // Async in-memory processing fallback
    setImmediate(async () => {
      await executeWorkflowJob(payload)
    })
  }
}
