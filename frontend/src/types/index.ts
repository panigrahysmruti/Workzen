export type Role = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER'

export interface User {
  id: string
  email: string
  name: string
  avatarUrl?: string
  createdAt: string
}

export interface Workspace {
  id: string
  name: string
  slug: string
  ownerId: string
  createdAt: string
  role?: Role
}

export type IntegrationProvider = 'GITHUB' | 'GOOGLE_DRIVE' | 'SLACK'
export type IntegrationStatus = 'CONNECTED' | 'DISCONNECTED' | 'ERROR' | 'REVOKED'

export interface Integration {
  id: string
  workspaceId: string
  provider: IntegrationProvider
  status: IntegrationStatus
  scopes: string[]
  accountIdentifier?: string
  metadata?: Record<string, any>
  expiresAt?: string
  lastConnectedAt?: string
  errorMessage?: string
}

export type MessageRole = 'USER' | 'ASSISTANT' | 'SYSTEM' | 'TOOL'

export interface ToolCall {
  id: string
  name: string
  arguments: Record<string, any>
}

export interface Message {
  id: string
  conversationId: string
  role: MessageRole
  content: string
  toolCalls?: ToolCall[]
  toolResults?: any
  metadata?: Record<string, any>
  createdAt: string
}

export interface Conversation {
  id: string
  workspaceId: string
  title: string
  createdAt: string
  updatedAt: string
}

export type ExecutionStatus = 'PENDING' | 'RUNNING' | 'AWAITING_APPROVAL' | 'COMPLETED' | 'FAILED' | 'CANCELLED'

export interface ToolExecution {
  id: string
  workspaceId: string
  conversationId?: string
  messageId?: string
  serverName: string
  toolName: string
  arguments: Record<string, any>
  result?: any
  status: ExecutionStatus
  requiresApproval: boolean
  approvedAt?: string
  approvedById?: string
  durationMs?: number
  error?: string
  createdAt: string
}

export interface Workflow {
  id: string
  workspaceId: string
  name: string
  description?: string
  triggerType: string
  definition: any
  isActive: boolean
  createdAt: string
}

export interface WorkflowRun {
  id: string
  workflowId: string
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'
  input?: any
  output?: any
  logs?: any[]
  startedAt: string
  completedAt?: string
}
