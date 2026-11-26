import { Router } from 'express'
import {
  listConversations,
  getConversation,
  createConversation,
  deleteConversation,
  sendMessage,
} from '../controllers/chat.controller.js'
import { requireAuth, requireWorkspace } from '../middleware/auth.js'

export const chatRouter = Router()

chatRouter.use(requireAuth, requireWorkspace)
chatRouter.get('/conversations', listConversations)
chatRouter.post('/conversations', createConversation)
chatRouter.get('/conversations/:id', getConversation)
chatRouter.delete('/conversations/:id', deleteConversation)
chatRouter.post('/message', sendMessage)
