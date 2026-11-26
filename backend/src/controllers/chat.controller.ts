import { Response } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { AuthenticatedRequest } from '../middleware/auth.js'
import { aiOrchestrator } from '../services/ai/orchestrator.service.js'

const sendMessageSchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().min(1, 'Message cannot be empty'),
})

export async function listConversations(req: AuthenticatedRequest, res: Response): Promise<void> {
  const workspaceId = req.workspaceId!
  const userId = req.user!.userId

  const conversations = await prisma.conversation.findMany({
    where: {
      workspaceId,
      userId,
    },
    orderBy: { updatedAt: 'desc' },
    include: {
      _count: {
        select: { messages: true },
      },
    },
  })

  res.json({ conversations })
}

export async function getConversation(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = req.params.id as string
  const workspaceId = req.workspaceId!

  const conversation = await prisma.conversation.findFirst({
    where: {
      id,
      workspaceId,
    },
    include: {
      messages: {
        orderBy: { createdAt: 'asc' },
      },
      executions: {
        orderBy: { createdAt: 'asc' },
      },
    },
  })

  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found' })
    return
  }

  res.json({ conversation })
}

export async function createConversation(req: AuthenticatedRequest, res: Response): Promise<void> {
  const workspaceId = req.workspaceId!
  const userId = req.user!.userId
  const { title } = req.body

  const conversation = await prisma.conversation.create({
    data: {
      workspaceId,
      userId,
      title: title || 'New Conversation',
    },
  })

  res.status(201).json({ conversation })
}

export async function deleteConversation(req: AuthenticatedRequest, res: Response): Promise<void> {
  const id = req.params.id as string
  const workspaceId = req.workspaceId!

  await prisma.conversation.deleteMany({
    where: {
      id,
      workspaceId,
    },
  })

  res.json({ message: 'Conversation deleted successfully' })
}

export async function sendMessage(req: AuthenticatedRequest, res: Response): Promise<void> {
  const workspaceId = req.workspaceId!
  const userId = req.user!.userId
  const { conversationId: rawId, message } = sendMessageSchema.parse(req.body)

  let conversationId = rawId

  if (!conversationId) {
    const title = message.slice(0, 30) + (message.length > 30 ? '...' : '')
    const conv = await prisma.conversation.create({
      data: {
        workspaceId,
        userId,
        title,
      },
    })
    conversationId = conv.id
  }

  try {
    const result = await aiOrchestrator.processUserMessage({
      workspaceId,
      userId,
      conversationId,
      userPrompt: message,
    })

    res.json({
      conversationId,
      assistantMessage: result.assistantMessage,
      toolExecutions: result.toolExecutions,
      requiresApproval: result.requiresApproval,
      approvalData: result.approvalData,
    })
  } catch (err: any) {
    console.error('Chat processing error:', err)
    res.status(500).json({
      error: 'AI assistant processing error',
      details: err.message,
    })
  }
}
