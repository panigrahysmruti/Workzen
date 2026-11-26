import { Router } from 'express'
import { listWorkflows, createWorkflow, runWorkflow, listWorkflowRuns } from '../controllers/workflow.controller.js'
import { requireAuth, requireWorkspace } from '../middleware/auth.js'

export const workflowRouter = Router()

workflowRouter.use(requireAuth, requireWorkspace)
workflowRouter.get('/', listWorkflows)
workflowRouter.post('/', createWorkflow)
workflowRouter.post('/:id/run', runWorkflow)
workflowRouter.get('/:id/runs', listWorkflowRuns)
