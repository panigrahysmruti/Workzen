import { Request, Response, NextFunction } from 'express'
import { verifyToken, TokenPayload } from '../lib/jwt.js'
import { prisma } from '../lib/prisma.js'

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload
  workspaceId?: string
  workspaceRole?: string
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization
    let token: string | undefined

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1]
    } else if (req.cookies && req.cookies.token) {
      token = req.cookies.token
    }

    if (!token) {
      res.status(401).json({ error: 'Authentication required. No token provided.' })
      return
    }

    const payload = verifyToken(token)
    req.user = payload
    next()
  } catch (err: any) {
    res.status(401).json({ error: 'Invalid or expired token', details: err.message })
  }
}

export async function requireWorkspace(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized: User not authenticated' })
      return
    }

    const workspaceId = (req.headers['x-workspace-id'] as string) || (req.query.workspaceId as string) || (req.body.workspaceId as string)

    if (!workspaceId) {
      // Find the user's default/first workspace
      const member = await prisma.workspaceMember.findFirst({
        where: { userId: req.user.userId },
        include: { workspace: true }
      })

      if (!member) {
        res.status(404).json({ error: 'No workspace found for this user. Please create one.' })
        return
      }

      req.workspaceId = member.workspaceId
      req.workspaceRole = member.role
      next()
      return
    }

    // Verify user is a member of this workspace
    const member = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId: req.user.userId,
        },
      },
    })

    if (!member) {
      res.status(403).json({ error: 'Forbidden: You do not have access to this workspace' })
      return
    }

    req.workspaceId = workspaceId
    req.workspaceRole = member.role
    next()
  } catch (err: any) {
    res.status(500).json({ error: 'Workspace validation failed', details: err.message })
  }
}
