import React, { useEffect, useState } from 'react'
import { apiRequest } from '../lib/api'
import { getSocket } from '../lib/socket'
import { 
  Workflow as WorkflowIcon, 
  Play, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  ChevronRight,
  Loader2,
  Terminal,
  Layers
} from 'lucide-react'
import { formatDate } from '../lib/utils'

export const Workflows: React.FC = () => {
  const [workflows, setWorkflows] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [runningWorkflowId, setRunningWorkflowId] = useState<string | null>(null)
  const [selectedWorkflowRuns, setSelectedWorkflowRuns] = useState<{ id: string; runs: any[] } | null>(null)
  const [runsLoading, setRunsLoading] = useState(false)

  useEffect(() => {
    loadWorkflows()

    const socket = getSocket()
    const handleRunUpdate = (data: any) => {
      if (selectedWorkflowRuns) {
        loadWorkflowRuns(selectedWorkflowRuns.id)
      }
      setRunningWorkflowId(null)
    }

    socket.on('workflow_run_updated', handleRunUpdate)
    return () => {
      socket.off('workflow_run_updated', handleRunUpdate)
    }
  }, [selectedWorkflowRuns])

  const loadWorkflows = async () => {
    setLoading(true)
    try {
      const data = await apiRequest<{ workflows: any[] }>('/workflows')
      setWorkflows(data.workflows || [])
    } catch (err) {
      console.error('Failed to load workflows:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleRunWorkflow = async (workflowId: string) => {
    setRunningWorkflowId(workflowId)
    try {
      const res = await apiRequest<{ runId: string }>(`/workflows/${workflowId}/run`, {
        method: 'POST',
      })
      loadWorkflowRuns(workflowId)
    } catch (err: any) {
      alert(`Run failed: ${err.message}`)
      setRunningWorkflowId(null)
    }
  }

  const loadWorkflowRuns = async (workflowId: string) => {
    setRunsLoading(true)
    try {
      const data = await apiRequest<{ runs: any[] }>(`/workflows/${workflowId}/runs`)
      setSelectedWorkflowRuns({ id: workflowId, runs: data.runs || [] })
    } catch (err) {
      console.error('Failed to load runs:', err)
    } finally {
      setRunsLoading(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-100">Workflow Automation</h1>
        <p className="text-xs text-slate-400 mt-1">
          Execute multi-step tasks across connected applications with background queue processing.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Workflows List */}
        <div className="lg:col-span-2 space-y-4">
          {workflows.map((wf) => {
            const steps = wf.definition?.steps || []
            const isRunning = runningWorkflowId === wf.id

            return (
              <div
                key={wf.id}
                className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4 hover:border-slate-700 transition"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                      <WorkflowIcon className="w-4 h-4 text-blue-400" />
                      {wf.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {wf.description}
                    </p>
                  </div>

                  <button
                    onClick={() => handleRunWorkflow(wf.id)}
                    disabled={isRunning}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-600/20 disabled:opacity-50 transition"
                  >
                    {isRunning ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Queued...
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" /> Execute
                      </>
                    )}
                  </button>
                </div>

                {/* Steps Visualizer */}
                <div className="rounded-xl bg-slate-950/60 p-3 border border-slate-800/80">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-2">
                    Orchestrated Steps ({steps.length})
                  </div>
                  <div className="space-y-1.5">
                    {steps.map((st: any, idx: number) => (
                      <div key={idx} className="flex items-center gap-2 text-xs text-slate-300">
                        <span className="w-4 h-4 rounded-full bg-slate-800 text-[10px] font-mono flex items-center justify-center text-slate-400">
                          {idx + 1}
                        </span>
                        <span className="font-medium">{st.name}</span>
                        <span className="text-[10px] font-mono text-blue-400/80">({st.tool})</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs">
                  <span className="text-slate-500">
                    {wf._count?.runs || 0} run{wf._count?.runs !== 1 ? 's' : ''} logged
                  </span>
                  <button
                    onClick={() => loadWorkflowRuns(wf.id)}
                    className="text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1"
                  >
                    View Execution History <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {/* Execution Runs Drawer */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 flex flex-col h-[600px]">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-400" />
            Execution Runs & Step Logs
          </h3>

          {!selectedWorkflowRuns ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-xs text-slate-500">
              Select "View Execution History" on any workflow to inspect step-by-step telemetry and results.
            </div>
          ) : runsLoading ? (
            <div className="flex-1 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
            </div>
          ) : selectedWorkflowRuns.runs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-xs text-slate-500">
              No executions found for this workflow yet. Click "Execute" to run it!
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {selectedWorkflowRuns.runs.map((r: any) => (
                <div
                  key={r.id}
                  className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        r.status === 'COMPLETED'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : r.status === 'RUNNING'
                          ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                          : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                      }`}
                    >
                      {r.status}
                    </span>
                    <span className="text-[10px] text-slate-400">{formatDate(r.startedAt)}</span>
                  </div>

                  {/* Step Logs */}
                  {r.logs && Array.isArray(r.logs) && (
                    <div className="space-y-1 pt-1 border-t border-slate-800/80 font-mono text-[10px]">
                      {r.logs.map((log: any, idx: number) => (
                        <div key={idx} className="flex items-center justify-between text-slate-300">
                          <span>{log.name}</span>
                          <span className={log.status === 'COMPLETED' ? 'text-emerald-400' : 'text-rose-400'}>
                            {log.status} ({log.durationMs || 0}ms)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {r.output && (
                    <div className="pt-2 text-[10px] font-mono text-slate-400 bg-slate-900/80 p-2 rounded border border-slate-800 overflow-x-auto max-h-32">
                      <pre>{JSON.stringify(r.output, null, 2)}</pre>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
