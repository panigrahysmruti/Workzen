import React, { useState } from 'react'
import { useAuthStore } from '../stores/authStore'
import { apiRequest } from '../lib/api'
import { User, Building, ShieldCheck, Sparkles, Key, Plus } from 'lucide-react'

export const Settings: React.FC = () => {
  const { user, currentWorkspace, workspaces, setCurrentWorkspace, loadWorkspaces } = useAuthStore()
  const [newWsName, setNewWsName] = useState('')
  const [creatingWs, setCreatingWs] = useState(false)
  const [wsMessage, setWsMessage] = useState('')

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newWsName.trim()) return
    setCreatingWs(true)
    setWsMessage('')

    try {
      const res = await apiRequest<{ workspace: any }>('/workspaces', {
        method: 'POST',
        body: JSON.stringify({ name: newWsName.trim() }),
      })
      await loadWorkspaces()
      setCurrentWorkspace(res.workspace)
      setNewWsName('')
      setWsMessage('Workspace created successfully!')
    } catch (err: any) {
      setWsMessage(`Failed: ${err.message}`)
    } finally {
      setCreatingWs(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-100">Workspace & Account Settings</h1>
        <p className="text-xs text-slate-400 mt-1">
          Manage your profile, workspaces, security keys, and AI configuration.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* User Profile Card */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <User className="w-4 h-4 text-blue-400" />
            User Profile
          </h3>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Name</span>
              <span className="text-sm font-semibold text-slate-100">{user?.name}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Email</span>
              <span className="text-sm font-semibold text-slate-100">{user?.email}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">User ID</span>
              <span className="font-mono text-slate-400 text-[11px]">{user?.id}</span>
            </div>
          </div>
        </div>

        {/* Current Workspace Card */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Building className="w-4 h-4 text-blue-400" />
            Active Workspace
          </h3>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Workspace Name</span>
              <span className="text-sm font-semibold text-slate-100">{currentWorkspace?.name}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Slug</span>
              <span className="font-mono text-slate-400 text-[11px]">{currentWorkspace?.slug}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Workspace ID</span>
              <span className="font-mono text-slate-400 text-[11px]">{currentWorkspace?.id}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Create New Workspace */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <Plus className="w-4 h-4 text-blue-400" />
          Create New Workspace
        </h3>

        {wsMessage && (
          <div className="p-2.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs">
            {wsMessage}
          </div>
        )}

        <form onSubmit={handleCreateWorkspace} className="flex gap-3 max-w-md">
          <input
            type="text"
            required
            value={newWsName}
            onChange={(e) => setNewWsName(e.target.value)}
            placeholder="Workspace Name (e.g. Production Team)"
            className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          <button
            type="submit"
            disabled={creatingWs}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-600/20 disabled:opacity-50 transition"
          >
            {creatingWs ? 'Creating...' : 'Create'}
          </button>
        </form>
      </div>

      {/* System Security & AI Architecture Info */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3 text-xs leading-relaxed">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          Security Architecture & Protections
        </h3>
        <ul className="list-disc list-inside text-slate-400 space-y-1">
          <li><strong>Credential Vault:</strong> Third-party OAuth tokens and secrets are encrypted with AES-256-GCM using unique initialization vectors.</li>
          <li><strong>Human-In-The-Loop:</strong> All mutating/write operations (e.g., creating issues, sending messages) enforce mandatory user approval before dispatch.</li>
          <li><strong>Prompt Shielding:</strong> Retrieved external repository data, Slack discussions, and Google Drive document bodies are encapsulated in isolated untrusted tags.</li>
          <li><strong>Model Context Protocol (MCP):</strong> Native tool discovery and execution conforming to the open MCP specification.</li>
        </ul>
      </div>
    </div>
  )
}
