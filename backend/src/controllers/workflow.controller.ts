import { Response } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { AuthenticatedRequest } from '../middleware/auth.js'
import { enqueueWorkflowRun } from '../services/queue/queue.service.js'

const createWorkflowSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  definition: z.object({
    steps: z.array(
      z.object({
        name: z.string(),
        tool: z.string(),
        arguments: z.record(z.any()),
        passPreviousResult: z.boolean().optional(),
        continueOnError: z.boolean().optional(),
      })
    ),
  }),
})

export async function listWorkflows(req: AuthenticatedRequest, res: Response): Promise<void> {
  const workspaceId = req.workspaceId!

  let workflows = await prisma.workflow.findMany({
    where: { workspaceId },
    orderBy: { createdAt: 'desc' },
    include: {
      _count: { select: { runs: true } },
    },
  })

  if (workflows.length === 0) {
    const defaultTemplates = [
      {
        name: 'Daily Developer Report',
        description: 'Retrieves recent GitHub commits, open pull requests, and Slack conversations to summarize developer activity.',
        triggerType: 'MANUAL',
        definition: {
          steps: [
            {
              name: 'Fetch GitHub Commits',
              tool: 'github_list_repositories',
              arguments: { sort: 'updated' },
            },
            {
              name: 'Scan Slack Channels',
              tool: 'slack_search_messages',
              arguments: { query: 'standup OR completed OR release', count: 5 },
            },
          ],
        },
      },
      {
        name: 'Bug-to-Issue Tracker',
        description: 'Scans Slack for reported bugs, formats an issue description, and requests approval to create a GitHub issue.',
        triggerType: 'MANUAL',
        definition: {
          steps: [
            {
              name: 'Find Bug Discussions',
              tool: 'slack_search_messages',
              arguments: { query: 'bug OR error OR issue', count: 5 },
            },
          ],
        },
      },
      {
        name: 'Project Research Aggregator',
        description: 'Cross-searches Google Drive for project specifications and Slack discussions.',
        triggerType: 'MANUAL',
        definition: {
          steps: [
            {
              name: 'Search Google Drive Docs',
              tool: 'drive_search_files',
              arguments: { query: 'proposal' },
            },
            {
              name: 'Search Project Slack Threads',
              tool: 'slack_search_messages',
              arguments: { query: 'project proposal', count: 5 },
            },
          ],
        },
      },
    ]

    for (const t of defaultTemplates) {
      await prisma.workflow.create({
        data: {
          workspaceId,
          userId: req.user!.userId,
          name: t.name,
          description: t.description,
          triggerType: t.triggerType,
          definition: t.definition,
        },
      })
    }

    workflows = await prisma.workflow.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { runs: true } },
      },
    })
  }

  res.json({ workflows })
}

export async function createWorkflow(req: AuthenticatedRequest, res: Response): Promise<void> {
  const workspaceId = req.workspaceId!
  const userId = req.user!.userId
  const { name, description, definition } = createWorkflowSchema.parse(req.body)

  const workflow = await prisma.workflow.create({
    data: {
      workspaceId,
      userId,
      name,
      description,
      definition,
    },
  })

  res.status(201).json({ workflow })
}

export async function runWorkflow(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = req.params.id as string
  const workspaceId = req.workspaceId!

  const workflow = await prisma.workflow.findFirst({
    where: { id, workspaceId },
  })

  if (!workflow) {
    res.status(404).json({ error: 'Workflow not found' })
    return
  }

  const run = await prisma.workflowRun.create({
    data: {
      workflowId: workflow.id,
      status: 'PENDING',
      input: req.body.input || null,
    },
  })

  await enqueueWorkflowRun({
    runId: run.id,
    workflowId: workflow.id,
    workspaceId,
    definition: workflow.definition,
  })

  res.status(202).json({
    message: 'Workflow execution queued',
    runId: run.id,
  })
}

export async function listWorkflowRuns(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = req.params.id as string
  const workspaceId = req.workspaceId!

  const workflow = await prisma.workflow.findFirst({
    where: { id, workspaceId },
  })

  if (!workflow) {
    res.status(404).json({ error: 'Workflow not found' })
    return
  }

  const runs = await prisma.workflowRun.findMany({
    where: { workflowId: id },
    orderBy: { startedAt: 'desc' },
    take: 20,
  })

  res.json({ runs })
}
