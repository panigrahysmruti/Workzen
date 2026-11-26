import { Router } from 'express'
import { authRouter } from './auth.routes.js'
import { workspaceRouter } from './workspace.routes.js'
import { integrationRouter } from './integration.routes.js'
import { chatRouter } from './chat.routes.js'
import { mcpRouter } from './mcp.routes.js'
import { approvalRouter } from './approval.routes.js'
import { workflowRouter } from './workflow.routes.js'
import { activityRouter } from './activity.routes.js'

export const apiRouter = Router()

apiRouter.use('/auth', authRouter)
apiRouter.use('/workspaces', workspaceRouter)
apiRouter.use('/integrations', integrationRouter)
apiRouter.use('/chat', chatRouter)
apiRouter.use('/mcp', mcpRouter)
apiRouter.use('/approvals', approvalRouter)
apiRouter.use('/workflows', workflowRouter)
apiRouter.use('/activity', activityRouter)
