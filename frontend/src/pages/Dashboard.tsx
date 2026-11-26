import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { apiRequest } from '../lib/api'
import { 
  Bot, 
  Layers, 
  Workflow, 
  History, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  ShieldAlert,
  Github,
  HardDrive,
  MessageSquare
} from 'lucide-react'
import { formatDate } from '../lib/utils'

export const Dashboard: React.FC = () => {
  const { user, currentWorkspace } = useAuthStore()
  const navigate = useNavigate()
  const [integrations, setIntegrations] = useState<any[]>([])
  const [recentActivity, setRecentActivity] = useState<any[]>([])
  const [pendingApprovals, setPendingApprovals] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadDashboardData()
  }, [currentWorkspace])

  const loadDashboardData = async () => {
    if (!currentWorkspace) return
    setLoading(true)
    try {
      const [intRes, actRes, appRes] = await Promise.all([
        apiRequest<{ integrations: any[] }>('/integrations'),
        apiRequest<{ executions: any[] }>('/activity'),
        apiRequest<{ approvals: any[] }>('/approvals'),
      ])
      setIntegrations(intRes.integrations || [])
      setRecentActivity((actRes.executions || []).slice(0, 5))
      setPendingApprovals(appRes.approvals || [])
    } catch (err) {
      console.error('Failed to load dashboard data:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleQuickPrompt = (prompt: string) => {
    navigate('/assistant', { state: { initialPrompt: prompt } })
  }

  const connectedCount = integrations.filter((i) => i.isConnected).length

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Welcome Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-900/30 via-indigo-900/20 to-slate-900 border border-blue-500/20 p-6 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-medium mb-3">
              <Sparkles className="w-3.5 h-3.5" /> Model Context Protocol (MCP) Orchestrator
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-100">
              Welcome back, {user?.name || 'Developer'}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Active workspace: <span className="text-slate-200 font-semibold">{currentWorkspace?.name}</span> • {connectedCount} of 3 integrations active
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/assistant"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium text-sm transition shadow-lg shadow-blue-600/20"
            >
              <Bot className="w-4 h-4" />
              Open AI Assistant
            </Link>
          </div>
        </div>
      </div>

      {/* Pending Approval Warning Card */}
      {pendingApprovals.length > 0 && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-400" />
            <div>
              <p className="text-sm font-semibold text-amber-300">
                {pendingApprovals.length} Sensitive Action{pendingApprovals.length > 1 ? 's' : ''} Awaiting Your Approval
              </p>
              <p className="text-xs text-amber-200/70">
                Action requests on external apps require Human-in-the-loop authorization.
              </p>
            </div>
          </div>
          <Link
            to="/assistant"
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition"
          >
            Review Actions
          </Link>
        </div>
      )}

      {/* Connected Integrations Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
            Connected Applications
          </h2>
          <Link to="/integrations" className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1">
            Manage <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* GitHub */}
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center text-slate-200">
                  <Github className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-200">GitHub</h3>
                  <p className="text-xs text-slate-400">Repositories, PRs & Issues</p>
                </div>
              </div>
              {integrations.find((i) => i.provider === 'GITHUB')?.isConnected ? (
                <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  <CheckCircle2 className="w-3 h-3" /> Connected
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                  Disconnected
                </span>
              )}
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
              <span className="text-slate-400">5 MCP Tools</span>
              <Link to="/integrations" className="text-blue-400 hover:underline">
                Configure
              </Link>
            </div>
          </div>

          {/* Google Drive */}
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center text-slate-200">
                  <HardDrive className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-200">Google Drive</h3>
                  <p className="text-xs text-slate-400">Docs, Spreadsheets & Files</p>
                </div>
              </div>
              {integrations.find((i) => i.provider === 'GOOGLE_DRIVE')?.isConnected ? (
                <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  <CheckCircle2 className="w-3 h-3" /> Connected
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                  Disconnected
                </span>
              )}
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
              <span className="text-slate-400">3 MCP Tools</span>
              <Link to="/integrations" className="text-blue-400 hover:underline">
                Configure
              </Link>
            </div>
          </div>

          {/* Slack */}
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-slate-800 flex items-center justify-center text-slate-200">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-200">Slack</h3>
                  <p className="text-xs text-slate-400">Channels & Threads</p>
                </div>
              </div>
              {integrations.find((i) => i.provider === 'SLACK')?.isConnected ? (
                <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  <CheckCircle2 className="w-3 h-3" /> Connected
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                  Disconnected
                </span>
              )}
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
              <span className="text-slate-400">3 MCP Tools</span>
              <Link to="/integrations" className="text-blue-400 hover:underline">
                Configure
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Suggested Quick Natural Language Actions */}
      <div>
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">
          Quick Cross-App Actions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            {
              title: 'Summarize GitHub Activity',
              desc: 'Pull latest commits & PRs across repositories',
              prompt: 'Summarize my latest GitHub activity and open pull requests.',
            },
            {
              title: 'Search Project Proposals',
              desc: 'Find specifications in Google Drive',
              prompt: 'Find any project proposals or documentation in Google Drive.',
            },
            {
              title: 'Bug-to-Issue Dispatch',
              desc: 'Find bugs discussed in Slack and create GitHub issue',
              prompt: 'Search Slack for any reported bugs and draft a GitHub issue for them.',
            },
            {
              title: 'Daily Developer Report',
              desc: 'Synthesize updates across GitHub and Slack',
              prompt: 'Prepare my daily developer activity report using GitHub and Slack.',
            },
            {
              title: 'Audit Repository PRs',
              desc: 'Inspect open pull requests needing review',
              prompt: 'List all open pull requests across my GitHub repositories.',
            },
            {
              title: 'Release Discussions',
              desc: 'Search Slack discussions regarding upcoming release',
              prompt: 'Search Slack for discussions about the upcoming release.',
            },
          ].map((action, idx) => (
            <button
              key={idx}
              onClick={() => handleQuickPrompt(action.prompt)}
              className="text-left p-3.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-blue-500/40 hover:bg-slate-800/50 transition group"
            >
              <div className="flex items-center justify-between text-slate-200 font-medium text-xs mb-1">
                <span>{action.title}</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-blue-400 group-hover:translate-x-0.5 transition" />
              </div>
              <p className="text-[11px] text-slate-400">{action.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Recent Activity Log */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
            Recent Tool Executions
          </h2>
          <Link to="/activity" className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1">
            View All <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
          {recentActivity.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No executions logged yet. Start chatting in the AI Assistant!
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {recentActivity.map((act) => (
                <div key={act.id} className="p-3.5 flex items-center justify-between hover:bg-slate-800/30 transition">
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-blue-300 border border-slate-700">
                      {act.serverName}
                    </span>
                    <span className="text-xs font-medium text-slate-200">{act.toolName}</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-400">
                    <span className={
                      act.status === 'COMPLETED' ? 'text-emerald-400 font-medium' :
                      act.status === 'AWAITING_APPROVAL' ? 'text-amber-400 font-medium' :
                      act.status === 'FAILED' ? 'text-rose-400 font-medium' : 'text-slate-400'
                    }>
                      {act.status}
                    </span>
                    <span>{formatDate(act.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
