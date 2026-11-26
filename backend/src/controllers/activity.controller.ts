import { Response } from 'express'
import { prisma } from '../lib/prisma.js'
import { AuthenticatedRequest } from '../middleware/auth.js'

export async function listActivity(req: AuthenticatedRequest, res: Response): Promise<void> {
  const workspaceId = req.workspaceId!
  const status = req.query.status as any
  const server = req.query.server as any

  const whereClause: any = { workspaceId }
  if (status) {
    whereClause.status = status
  }
  if (server) {
    whereClause.serverName = server
  }

  const executions = await prisma.toolExecution.findMany({
    where: whereClause,
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      conversation: {
        select: {
          id: true,
          title: true,
        },
      },
      approvedBy: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  })

  res.json({ executions })
}

export async function getActivityDetails(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = req.params.id as string
  const workspaceId = req.workspaceId!

  const execution = await prisma.toolExecution.findFirst({
    where: { id, workspaceId },
    include: {
      conversation: true,
      approvedBy: true,
    },
  })

  if (!execution) {
    res.status(404).json({ error: 'Activity record not found' })
    return
  }

  res.json({ execution })
}
