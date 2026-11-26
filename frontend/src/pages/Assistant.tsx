import React, { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { apiRequest } from '../lib/api'
import { getSocket } from '../lib/socket'
import { 
  Bot, 
  Send, 
  Plus, 
  Trash2, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Sparkles, 
  ChevronRight,
  ShieldAlert,
  Loader2,
  Terminal,
  ExternalLink
} from 'lucide-react'
import { formatDate } from '../lib/utils'

interface ChatMessage {
  id: string
  role: 'USER' | 'ASSISTANT' | 'SYSTEM'
  content: string
  toolCalls?: any[]
  createdAt: string
}

interface ConversationItem {
  id: string
  title: string
  createdAt: string
}

export const Assistant: React.FC = () => {
  const location = useLocation()
  const [conversations, setConversations] = useState<ConversationItem[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)
  const [executionStatusText, setExecutionStatusText] = useState<string | null>(null)
  const [pendingApprovals, setPendingApprovals] = useState<any[]>([])

  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    loadConversations()
    loadApprovals()

    const socket = getSocket()

    const handleExecutionStarted = (data: any) => {
      setExecutionStatusText(`Calling MCP tool: ${data.toolName}...`)
    }

    const handleExecutionCompleted = (data: any) => {
      setExecutionStatusText(`Completed tool: ${data.toolName} (${data.durationMs}ms)`)
      setTimeout(() => setExecutionStatusText(null), 3000)
      loadApprovals()
    }

    const handleApprovalRequired = (data: any) => {
      setExecutionStatusText(`Action requires approval: ${data.toolName}`)
      loadApprovals()
    }

    socket.on('tool_execution_started', handleExecutionStarted)
    socket.on('tool_execution_completed', handleExecutionCompleted)
    socket.on('tool_approval_required', handleApprovalRequired)

    return () => {
      socket.off('tool_execution_started', handleExecutionStarted)
      socket.off('tool_execution_completed', handleExecutionCompleted)
      socket.off('tool_approval_required', handleApprovalRequired)
    }
  }, [])

  useEffect(() => {
    if (activeConversationId) {
      loadMessages(activeConversationId)
    }
  }, [activeConversationId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isProcessing, executionStatusText])

  // Handle incoming prompt from Dashboard quick links
  useEffect(() => {
    if (location.state && location.state.initialPrompt) {
      setInputMessage(location.state.initialPrompt)
    }
  }, [location.state])

  const loadConversations = async () => {
    try {
      const data = await apiRequest<{ conversations: ConversationItem[] }>('/chat/conversations')
      setConversations(data.conversations || [])
      if (data.conversations && data.conversations.length > 0 && !activeConversationId) {
        setActiveConversationId(data.conversations[0].id)
      }
    } catch (err) {
      console.error('Failed to load conversations:', err)
    }
  }

  const loadApprovals = async () => {
    try {
      const data = await apiRequest<{ approvals: any[] }>('/approvals')
      setPendingApprovals(data.approvals || [])
    } catch (err) {
      console.error('Failed to load approvals:', err)
    }
  }

  const loadMessages = async (convId: string) => {
    try {
      const data = await apiRequest<{ conversation: { messages: ChatMessage[] } }>(`/chat/conversations/${convId}`)
      setMessages(data.conversation.messages || [])
    } catch (err) {
      console.error('Failed to load messages:', err)
    }
  }

  const handleNewConversation = async () => {
    try {
      const data = await apiRequest<{ conversation: ConversationItem }>('/chat/conversations', {
        method: 'POST',
        body: JSON.stringify({ title: 'New Conversation' }),
      })
      setConversations([data.conversation, ...conversations])
      setActiveConversationId(data.conversation.id)
      setMessages([])
    } catch (err) {
      console.error('Failed to create conversation:', err)
    }
  }

  const handleDeleteConversation = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    try {
      await apiRequest(`/chat/conversations/${id}`, { method: 'DELETE' })
      const filtered = conversations.filter((c) => c.id !== id)
      setConversations(filtered)
      if (activeConversationId === id) {
        setActiveConversationId(filtered.length > 0 ? filtered[0].id : null)
        setMessages([])
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err)
    }
  }

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputMessage.trim() || isProcessing) return

    const prompt = inputMessage.trim()
    setInputMessage('')

    // Append optimistic user message
    const tempUserMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      role: 'USER',
      content: prompt,
      createdAt: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempUserMsg])
    setIsProcessing(true)
    setExecutionStatusText('AI Orchestrator analyzing intent...')

    try {
      const res = await apiRequest<{
        conversationId: string
        assistantMessage: ChatMessage
        toolExecutions: any[]
        requiresApproval: boolean
      }>('/chat/message', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeConversationId || undefined,
          message: prompt,
        }),
      })

      if (!activeConversationId) {
        setActiveConversationId(res.conversationId)
        loadConversations()
      }

      setMessages((prev) => [...prev, res.assistantMessage])
      loadApprovals()
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'ASSISTANT',
          content: `⚠️ Error executing request: ${err.message}`,
          createdAt: new Date().toISOString(),
        },
      ])
    } finally {
      setIsProcessing(false)
      setExecutionStatusText(null)
    }
  }

  const handleApprove = async (approvalId: string) => {
    try {
      await apiRequest(`/approvals/${approvalId}/approve`, { method: 'POST' })
      loadApprovals()
      if (activeConversationId) {
        loadMessages(activeConversationId)
      }
    } catch (err: any) {
      alert(`Approval execution failed: ${err.message}`)
    }
  }

  const handleReject = async (approvalId: string) => {
    try {
      await apiRequest(`/approvals/${approvalId}/reject`, { method: 'POST' })
      loadApprovals()
      if (activeConversationId) {
        loadMessages(activeConversationId)
      }
    } catch (err: any) {
      alert(`Reject failed: ${err.message}`)
    }
  }

  return (
    <div className="h-[calc(100vh-7rem)] flex rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden shadow-2xl backdrop-blur-md">
      {/* Sessions Sidebar */}
      <div className="w-72 border-r border-slate-800 bg-slate-950/40 flex flex-col hidden md:flex">
        <div className="p-3 border-b border-slate-800 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider px-2">
            Conversations
          </span>
          <button
            onClick={handleNewConversation}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 text-xs font-medium border border-blue-500/30 transition"
          >
            <Plus className="w-3.5 h-3.5" /> New
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">No chats yet</div>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => setActiveConversationId(conv.id)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium cursor-pointer transition group ${
                  activeConversationId === conv.id
                    ? 'bg-blue-600/15 text-blue-300 border border-blue-500/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <div className="truncate flex-1 pr-2">
                  <p className="truncate">{conv.title}</p>
                  <span className="text-[10px] text-slate-500">{formatDate(conv.createdAt)}</span>
                </div>
                <button
                  onClick={(e) => handleDeleteConversation(e, conv.id)}
                  className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Interface */}
      <div className="flex-1 flex flex-col h-full bg-slate-900/30">
        {/* Chat Header */}
        <div className="h-14 border-b border-slate-800 px-6 flex items-center justify-between bg-slate-900/80">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-slate-200 block">AI Personal Assistant</span>
              <span className="text-[10px] text-emerald-400 flex items-center gap-1 font-mono">
                ● MCP Ready (GitHub, Google Drive, Slack)
              </span>
            </div>
          </div>

          {pendingApprovals.length > 0 && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{pendingApprovals.length} Approval Pending</span>
            </div>
          )}
        </div>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 && !isProcessing ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 max-w-lg mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600/30 to-indigo-600/30 border border-blue-500/30 flex items-center justify-center text-blue-400 mb-4 shadow-xl">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-slate-200">What would you like to accomplish?</h3>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                I can autonomously inspect your GitHub repositories, search project specs in Google Drive, and monitor Slack conversations for bugs and release announcements.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'USER' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role !== 'USER' && (
                  <div className="w-8 h-8 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-2xl rounded-2xl p-4 text-xs leading-relaxed space-y-2 ${
                    msg.role === 'USER'
                      ? 'bg-blue-600 text-white rounded-tr-sm shadow-md shadow-blue-600/10'
                      : 'bg-slate-800/80 text-slate-200 border border-slate-700/60 rounded-tl-sm'
                  }`}
                >
                  {/* Tool execution badge if assistant used tools */}
                  {msg.toolCalls && msg.toolCalls.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-700/60">
                      {msg.toolCalls.map((tc: any, i: number) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900/80 text-blue-300 font-mono text-[10px] border border-blue-500/20"
                        >
                          <Terminal className="w-3 h-3 text-blue-400" />
                          {tc.name}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="whitespace-pre-wrap font-sans">{msg.content}</div>

                  <div
                    className={`text-[10px] text-right ${
                      msg.role === 'USER' ? 'text-blue-200/70' : 'text-slate-400'
                    }`}
                  >
                    {formatDate(msg.createdAt)}
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Pending Approvals Cards */}
          {pendingApprovals.map((app) => (
            <div
              key={app.id}
              className="max-w-2xl ml-11 rounded-2xl bg-slate-950 border-2 border-amber-500/40 p-4 shadow-xl shadow-amber-500/5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    <ShieldAlert className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-100">Approval Required (Write Operation)</h4>
                    <p className="text-[11px] text-slate-400">
                      Target Server: <span className="font-semibold text-slate-200">{app.serverName.toUpperCase()}</span> • Tool: <code className="text-blue-300">{app.toolName}</code>
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                  HITL Guard
                </span>
              </div>

              <div className="rounded-xl bg-slate-900 p-3 border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto">
                <pre>{JSON.stringify(app.arguments, null, 2)}</pre>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  onClick={() => handleReject(app.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-rose-300 text-xs font-medium border border-slate-700 transition"
                >
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </button>
                <button
                  onClick={() => handleApprove(app.id)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md shadow-emerald-600/20 transition"
                >
                  <CheckCircle className="w-3.5 h-3.5" /> Approve & Execute
                </button>
              </div>
            </div>
          ))}

          {/* Real-time status / spinner */}
          {isProcessing && (
            <div className="flex items-center gap-3 ml-11 text-xs text-blue-400 bg-blue-500/10 border border-blue-500/20 rounded-xl px-4 py-2.5 w-fit">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{executionStatusText || 'Orchestrating agent...'}</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/90">
          <form onSubmit={handleSendMessage} className="flex items-center gap-2">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Ask anything across GitHub, Google Drive, and Slack..."
              disabled={isProcessing}
              className="flex-1 bg-slate-950 border border-slate-700/80 rounded-xl px-4 py-3 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!inputMessage.trim() || isProcessing}
              className="px-4 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-blue-600/20 disabled:opacity-50 transition"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
