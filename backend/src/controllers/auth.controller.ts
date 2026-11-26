import { Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { generateToken } from '../lib/jwt.js'
import { AuthenticatedRequest } from '../middleware/auth.js'

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  workspaceName: z.string().optional(),
})

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required'),
})

export async function register(req: Request, res: Response): Promise<void> {
  const { email, password, name, workspaceName } = registerSchema.parse(req.body)

  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    res.status(409).json({ error: 'A user with this email already exists' })
    return
  }

  const passwordHash = await bcrypt.hash(password, 12)

  // Use a transaction to create user, personal workspace, and owner membership
  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        name,
      },
    })

    const initialWsName = workspaceName || `${name.split(' ')[0]}'s Workspace`
    const slug = `${initialWsName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Math.random().toString(36).substring(2, 7)}`

    const workspace = await tx.workspace.create({
      data: {
        name: initialWsName,
        slug,
        ownerId: user.id,
        members: {
          create: {
            userId: user.id,
            role: 'OWNER',
          },
        },
      },
    })

    return { user, workspace }
  })

  const token = generateToken({
    userId: result.user.id,
    email: result.user.email,
  })

  res.status(201).json({
    message: 'User registered successfully',
    token,
    user: {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      createdAt: result.user.createdAt,
    },
    workspace: result.workspace,
  })
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = loginSchema.parse(req.body)

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      memberships: {
        include: {
          workspace: true,
        },
      },
    },
  })

  if (!user) {
    res.status(401).json({ error: 'Invalid email or password' })
    return
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash)
  if (!isMatch) {
    res.status(401).json({ error: 'Invalid email or password' })
    return
  }

  const token = generateToken({
    userId: user.id,
    email: user.email,
  })

  const workspaces = user.memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    slug: m.workspace.slug,
    role: m.role,
  }))

  res.json({
    message: 'Login successful',
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
    },
    workspaces,
  })
}

export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.userId },
    include: {
      memberships: {
        include: {
          workspace: true,
        },
      },
    },
  })

  if (!user) {
    res.status(404).json({ error: 'User not found' })
    return
  }

  const workspaces = user.memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    slug: m.workspace.slug,
    role: m.role,
  }))

  res.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    },
    workspaces,
  })
}

export async function logout(req: Request, res: Response): Promise<void> {
  res.json({ message: 'Logged out successfully' })
}
