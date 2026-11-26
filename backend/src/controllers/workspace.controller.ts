import { Response } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { AuthenticatedRequest } from '../middleware/auth.js'

const createWorkspaceSchema = z.object({
  name: z.string().min(2, 'Workspace name must be at least 2 characters'),
})

export async function listWorkspaces(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = req.user!.userId

  const memberships = await prisma.workspaceMember.findMany({
    where: { userId },
    include: {
      workspace: {
        include: {
          _count: {
            select: {
              members: true,
              integrations: true,
              workflows: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  })

  const workspaces = memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    slug: m.workspace.slug,
    ownerId: m.workspace.ownerId,
    role: m.role,
    createdAt: m.workspace.createdAt,
    stats: m.workspace._count,
  }))

  res.json({ workspaces })
}

export async function createWorkspace(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = req.user!.userId
  const { name } = createWorkspaceSchema.parse(req.body)

  const slug = `${name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Math.random().toString(36).substring(2, 7)}`

  const workspace = await prisma.workspace.create({
    data: {
      name,
      slug,
      ownerId: userId,
      members: {
        create: {
          userId,
          role: 'OWNER',
        },
      },
    },
  })

  res.status(201).json({ workspace })
}

export async function getWorkspace(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = req.params.id as string
  const userId = req.user!.userId

  const member = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: id,
        userId,
      },
    },
  })

  if (!member) {
    res.status(404).json({ error: 'Workspace not found or access denied' })
    return
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              avatarUrl: true,
            },
          },
        },
      },
      integrations: {
        select: {
          id: true,
          provider: true,
          status: true,
          accountIdentifier: true,
          lastConnectedAt: true,
        },
      },
    },
  })

  res.json({
    workspace,
    role: member.role,
  })
}
