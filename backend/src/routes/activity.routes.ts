import { Router } from 'express'
import { listActivity, getActivityDetails } from '../controllers/activity.controller.js'
import { requireAuth, requireWorkspace } from '../middleware/auth.js'

export const activityRouter = Router()

activityRouter.use(requireAuth, requireWorkspace)
activityRouter.get('/', listActivity)
activityRouter.get('/:id', getActivityDetails)
