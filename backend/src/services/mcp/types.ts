export interface MCPToolParameter {
  type: string
  description?: string
  enum?: string[]
  items?: any
  properties?: Record<string, any>
  required?: string[]
}

export interface MCPToolDefinition {
  name: string
  description: string
  inputSchema: {
    type: string
    properties?: Record<string, any>
    required?: string[]
  }
  serverName: string
  isMutating?: boolean // write operations require approval
}

export interface MCPToolResult {
  content: Array<{
    type: 'text' | 'image' | 'resource'
    text?: string
    data?: string
    mimeType?: string
  }>
  isError?: boolean
}

export interface ToolExecutionContext {
  workspaceId: string
  userId: string
  credentials?: {
    accessToken?: string
    refreshToken?: string
  }
}
