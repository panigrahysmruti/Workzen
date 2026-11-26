import { Router } from 'express'
import { listServers, listTools, executeTool } from '../controllers/mcp.controller.js'
import { requireAuth, requireWorkspace } from '../middleware/auth.js'

export const mcpRouter = Router()

mcpRouter.use(requireAuth, requireWorkspace)
mcpRouter.get('/servers', listServers)
mcpRouter.get('/tools', listTools)
mcpRouter.post('/tools/execute', executeTool)
