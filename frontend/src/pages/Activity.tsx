import React, { useEffect, useState } from 'react'
import { apiRequest } from '../lib/api'
import { 
  History, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ShieldAlert, 
  RefreshCw,
  Terminal,
  Filter
} from 'lucide-react'
import { formatDate } from '../lib/utils'

export const Activity: React.FC = () => {
  const [executions, setExecutions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedExecution, setSelectedExecution] = useState<any | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [serverFilter, setServerFilter] = useState<string>('')

  useEffect(() => {
    loadActivity()
  }, [statusFilter, serverFilter])

  const loadActivity = async () => {
    setLoading(true)
    try {
      let url = '/activity'
      const params = new URLSearchParams()
      if (statusFilter) params.append('status', statusFilter)
      if (serverFilter) params.append('server', serverFilter)
      if (params.toString()) url += `?${params.toString()}`

      const data = await apiRequest<{ executions: any[] }>(url)
      setExecutions(data.executions || [])
    } catch (err) {
      console.error('Failed to load activity:', err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">Activity & Execution History</h1>
          <p className="text-xs text-slate-400 mt-1">
            Complete audit trail of AI model tool calls, MCP execution durations, and human approval events.
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2">
          <select
            value={serverFilter}
            onChange={(e) => setServerFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none"
          >
            <option value="">All Servers</option>
            <option value="github">GitHub</option>
            <option value="google-drive">Google Drive</option>
            <option value="slack">Slack</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="AWAITING_APPROVAL">Awaiting Approval</option>
            <option value="FAILED">Failed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <button
            onClick={loadActivity}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
              <tr>
                <th className="px-4 py-3.5">MCP Server</th>
                <th className="px-4 py-3.5">Tool Invoked</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Duration</th>
                <th className="px-4 py-3.5">Timestamp</th>
                <th className="px-4 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {executions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No activity logs recorded matching criteria.
                  </td>
                </tr>
              ) : (
                executions.map((act) => (
                  <tr key={act.id} className="hover:bg-slate-800/40 transition">
                    <td className="px-4 py-3">
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-800 text-blue-300 border border-slate-700">
                        {act.serverName}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-200">{act.toolName}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold text-[10px] px-2 py-0.5 rounded-full ${
                          act.status === 'COMPLETED'
                            ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
                            : act.status === 'AWAITING_APPROVAL'
                            ? 'text-amber-400 bg-amber-500/10 border border-amber-500/20'
                            : act.status === 'FAILED'
                            ? 'text-rose-400 bg-rose-500/10 border border-rose-500/20'
                            : 'text-slate-400 bg-slate-800'
                        }`}
                      >
                        {act.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400 font-mono">
                      {act.durationMs !== null ? `${act.durationMs}ms` : '-'}
                    </td>
                    <td className="px-4 py-3 text-slate-400">{formatDate(act.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setSelectedExecution(act)}
                        className="text-blue-400 hover:text-blue-300 font-medium"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Details Modal */}
      {selectedExecution && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Terminal className="w-4 h-4 text-blue-400" />
                Execution Audit: {selectedExecution.toolName}
              </h3>
              <button
                onClick={() => setSelectedExecution(null)}
                className="text-slate-400 hover:text-slate-200 text-xs"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-950 p-3 rounded-xl border border-slate-800">
                <div>
                  <span className="text-slate-400 text-[10px] block uppercase">Server</span>
                  <span className="font-semibold text-slate-200">{selectedExecution.serverName}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block uppercase">Status</span>
                  <span className="font-semibold text-slate-200">{selectedExecution.status}</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block uppercase">Duration</span>
                  <span className="font-semibold text-slate-200">{selectedExecution.durationMs || 0}ms</span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] block uppercase">Created At</span>
                  <span className="font-semibold text-slate-200">{formatDate(selectedExecution.createdAt)}</span>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                  Arguments Payload
                </span>
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 font-mono text-[11px] overflow-x-auto text-slate-300">
                  <pre>{JSON.stringify(selectedExecution.arguments, null, 2)}</pre>
                </div>
              </div>

              {selectedExecution.result && (
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                    Output Result
                  </span>
                  <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 font-mono text-[11px] overflow-x-auto text-slate-300 max-h-48">
                    <pre>{JSON.stringify(selectedExecution.result, null, 2)}</pre>
                  </div>
                </div>
              )}

              {selectedExecution.error && (
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-400 block mb-1">
                    Error Log
                  </span>
                  <div className="bg-rose-950/20 border border-rose-500/20 p-3 rounded-xl font-mono text-[11px] text-rose-300">
                    {selectedExecution.error}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
