import { Router } from 'express'
import { listWorkspaces, createWorkspace, getWorkspace } from '../controllers/workspace.controller.js'
import { requireAuth } from '../middleware/auth.js'

export const workspaceRouter = Router()

workspaceRouter.use(requireAuth)
workspaceRouter.get('/', listWorkspaces)
workspaceRouter.post('/', createWorkspace)
workspaceRouter.get('/:id', getWorkspace)
