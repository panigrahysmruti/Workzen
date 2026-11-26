import { Response } from 'express'
import { prisma } from '../lib/prisma.js'
import { AuthenticatedRequest } from '../middleware/auth.js'
import { aiOrchestrator } from '../services/ai/orchestrator.service.js'

export async function listApprovals(req: AuthenticatedRequest, res: Response): Promise<void> {
  const workspaceId = req.workspaceId!

  const approvals = await prisma.toolExecution.findMany({
    where: {
      workspaceId,
      status: 'AWAITING_APPROVAL',
    },
    orderBy: { createdAt: 'desc' },
    include: {
      conversation: {
        select: {
          id: true,
          title: true,
        },
      },
    },
  })

  res.json({ approvals })
}

export async function approveExecution(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = req.params.id as string
  const userId = req.user!.userId
  const workspaceId = req.workspaceId!

  const execution = await prisma.toolExecution.findFirst({
    where: { id, workspaceId },
  })

  if (!execution) {
    res.status(404).json({ error: 'Approval request not found' })
    return
  }

  if (execution.status !== 'AWAITING_APPROVAL') {
    res.status(400).json({ error: `Cannot approve execution with status ${execution.status}` })
    return
  }

  try {
    const updated = await aiOrchestrator.executeApprovedTool(id, userId)
    res.json({
      message: 'Action approved and executed successfully',
      execution: updated,
    })
  } catch (err: any) {
    res.status(500).json({
      error: 'Execution failed after approval',
      details: err.message,
    })
  }
}

export async function rejectExecution(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = req.params.id as string
  const workspaceId = req.workspaceId!

  const execution = await prisma.toolExecution.findFirst({
    where: { id, workspaceId },
  })

  if (!execution) {
    res.status(404).json({ error: 'Approval request not found' })
    return
  }

  const updated = await prisma.toolExecution.update({
    where: { id },
    data: {
      status: 'CANCELLED',
      error: 'Rejected by user',
    },
  })

  res.json({
    message: 'Action rejected',
    execution: updated,
  })
}
