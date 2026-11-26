import { Router } from 'express'
import {
  listIntegrations,
  getConnectUrl,
  handleOAuthCallback,
  connectManualToken,
  disconnectIntegration,
} from '../controllers/integration.controller.js'
import { requireAuth, requireWorkspace } from '../middleware/auth.js'

export const integrationRouter = Router()

// Public OAuth callback redirect from provider
integrationRouter.get('/:provider/callback', handleOAuthCallback as any)

// Protected endpoints
integrationRouter.use(requireAuth, requireWorkspace)
integrationRouter.get('/', listIntegrations)
integrationRouter.get('/:provider/connect', getConnectUrl)
integrationRouter.post('/manual', connectManualToken)
integrationRouter.delete('/:provider', disconnectIntegration)
