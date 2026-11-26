import React, { useEffect, useState } from 'react'
import { apiRequest } from '../lib/api'
import { 
  Github, 
  HardDrive, 
  MessageSquare, 
  CheckCircle2, 
  XCircle, 
  Key, 
  ExternalLink, 
  AlertCircle,
  HelpCircle,
  Lock,
  RefreshCw,
  LogOut
} from 'lucide-react'
import { formatDate } from '../lib/utils'

export const Integrations: React.FC = () => {
  const [integrations, setIntegrations] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [manualModalProvider, setManualModalProvider] = useState<string | null>(null)
  const [manualToken, setManualToken] = useState('')
  const [manualAccount, setManualAccount] = useState('')
  const [submittingManual, setSubmittingManual] = useState(false)
  const [manualError, setManualError] = useState('')

  useEffect(() => {
    loadIntegrations()
  }, [])

  const loadIntegrations = async () => {
    setLoading(true)
    try {
      const data = await apiRequest<{ integrations: any[] }>('/integrations')
      setIntegrations(data.integrations || [])
    } catch (err) {
      console.error('Failed to load integrations:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleOAuthConnect = async (provider: string) => {
    try {
      const res = await apiRequest<{ url: string }>(`/integrations/${provider.toLowerCase()}/connect`)
      if (res.url) {
        window.location.href = res.url
      }
    } catch (err: any) {
      alert(err.message)
    }
  }

  const handleDisconnect = async (provider: string) => {
    if (!confirm(`Are you sure you want to disconnect ${provider}?`)) return
    try {
      await apiRequest(`/integrations/${provider.toLowerCase()}`, { method: 'DELETE' })
      loadIntegrations()
    } catch (err: any) {
      alert(`Disconnect failed: ${err.message}`)
    }
  }

  const handleManualTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!manualModalProvider || !manualToken.trim()) return

    setSubmittingManual(true)
    setManualError('')

    try {
      await apiRequest('/integrations/manual', {
        method: 'POST',
        body: JSON.stringify({
          provider: manualModalProvider,
          accessToken: manualToken.trim(),
          accountIdentifier: manualAccount.trim() || undefined,
        }),
      })
      setManualModalProvider(null)
      setManualToken('')
      setManualAccount('')
      loadIntegrations()
    } catch (err: any) {
      setManualError(err.message || 'Failed to connect direct token')
    } finally {
      setSubmittingManual(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">Integrations Management</h1>
          <p className="text-xs text-slate-400 mt-1">
            Connect external accounts to make their MCP tools dynamically accessible to the AI assistant.
          </p>
        </div>
        <button
          onClick={loadIntegrations}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 border border-slate-700 transition w-fit"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Status
        </button>
      </div>

      {/* Grid of integrations */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {integrations.map((item) => {
          const isGitHub = item.provider === 'GITHUB'
          const isGoogle = item.provider === 'GOOGLE_DRIVE'
          const isSlack = item.provider === 'SLACK'

          const Icon = isGitHub ? Github : isGoogle ? HardDrive : MessageSquare

          return (
            <div
              key={item.provider}
              className={`rounded-2xl bg-slate-900 border p-5 flex flex-col justify-between transition-all ${
                item.isConnected
                  ? 'border-emerald-500/30 shadow-lg shadow-emerald-500/5'
                  : 'border-slate-800'
              }`}
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-200">
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-100">{item.name}</h3>
                      <p className="text-[11px] text-slate-400">
                        {isGitHub && 'Repositories, commits & issues'}
                        {isGoogle && 'Docs, files & drive search'}
                        {isSlack && 'Channels, history & messages'}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      item.isConnected
                        ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                        : 'text-slate-400 bg-slate-800/80 border-slate-700'
                    }`}
                  >
                    {item.isConnected ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> Connected
                      </>
                    ) : (
                      'Disconnected'
                    )}
                  </span>
                </div>

                {/* Account details if connected */}
                {item.isConnected && (
                  <div className="rounded-xl bg-slate-950/60 p-3 border border-slate-800/80 space-y-1 mb-4 text-xs">
                    <div className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">
                      Active Account
                    </div>
                    <div className="text-slate-200 font-semibold truncate">
                      {item.accountIdentifier || 'Connected'}
                    </div>
                    {item.lastConnectedAt && (
                      <div className="text-[10px] text-slate-400">
                        Linked: {formatDate(item.lastConnectedAt)}
                      </div>
                    )}
                  </div>
                )}

                {/* Scopes & capabilities */}
                <div className="space-y-1.5 mb-5">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                    Requested Scopes:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(item.scopes || []).map((s: string, idx: number) => (
                      <span
                        key={idx}
                        className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700/60"
                      >
                        {s.split('/').pop()}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-3 border-t border-slate-800/80">
                {item.isConnected ? (
                  <button
                    onClick={() => handleDisconnect(item.provider)}
                    className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-rose-950/30 hover:border-rose-500/30 hover:text-rose-400 border border-slate-700 text-slate-300 text-xs font-medium flex items-center justify-center gap-1.5 transition"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Disconnect
                  </button>
                ) : (
                  <div className="space-y-2">
                    {item.isOAuthConfigured ? (
                      <button
                        onClick={() => handleOAuthConnect(item.provider)}
                        className="w-full py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-md shadow-blue-600/20 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Connect with OAuth
                      </button>
                    ) : (
                      <div className="text-[11px] text-amber-400/90 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2 leading-relaxed">
                        OAuth credentials not in .env. Connect directly with Personal Access Token below:
                      </div>
                    )}

                    <button
                      onClick={() => {
                        setManualModalProvider(item.provider)
                        setManualError('')
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium flex items-center justify-center gap-1.5 transition"
                    >
                      <Key className="w-3.5 h-3.5 text-blue-400" /> Connect via Direct Token
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Manual Token Dialog */}
      {manualModalProvider && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Key className="w-4 h-4 text-blue-400" />
                Connect {manualModalProvider} with Token
              </h3>
              <button
                onClick={() => setManualModalProvider(null)}
                className="text-slate-400 hover:text-slate-200 text-xs"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Enter your access token or personal API key. Credentials will be encrypted at rest with AES-256-GCM.
            </p>

            {manualError && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                {manualError}
              </div>
            )}

            <form onSubmit={handleManualTokenSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Access Token / API Key
                </label>
                <input
                  type="password"
                  required
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  placeholder={
                    manualModalProvider === 'GITHUB'
                      ? 'ghp_...'
                      : manualModalProvider === 'SLACK'
                      ? 'xoxb-...'
                      : 'ya29....'
                  }
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Account Name / Label (Optional)
                </label>
                <input
                  type="text"
                  value={manualAccount}
                  onChange={(e) => setManualAccount(e.target.value)}
                  placeholder="e.g. My Workspace or username"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setManualModalProvider(null)}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingManual}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-600/20 disabled:opacity-50 transition"
                >
                  {submittingManual ? 'Saving...' : 'Save & Connect'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
