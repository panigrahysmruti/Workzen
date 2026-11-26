import { Router } from 'express'
import { listApprovals, approveExecution, rejectExecution } from '../controllers/approval.controller.js'
import { requireAuth, requireWorkspace } from '../middleware/auth.js'

export const approvalRouter = Router()

approvalRouter.use(requireAuth, requireWorkspace)
approvalRouter.get('/', listApprovals)
approvalRouter.post('/:id/approve', approveExecution)
approvalRouter.post('/:id/reject', rejectExecution)
