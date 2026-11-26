import { Response } from 'express'
import { AuthenticatedRequest } from '../middleware/auth.js'
import { mcpService, MCP_TOOL_DEFINITIONS } from '../services/mcp/mcpClient.service.js'

export async function listServers(req: AuthenticatedRequest, res: Response): Promise<void> {
  const servers = [
    {
      id: 'github',
      name: 'GitHub MCP Server',
      description: 'Interact with GitHub repositories, commits, pull requests, and issues.',
      status: 'AVAILABLE',
      transport: 'HTTPS / REST API MCP Provider',
    },
    {
      id: 'google-drive',
      name: 'Google Drive MCP Server',
      description: 'Search documents, read file contents, and summarize project files.',
      status: 'AVAILABLE',
      transport: 'HTTPS / REST API MCP Provider',
    },
    {
      id: 'slack',
      name: 'Slack MCP Server',
      description: 'Search channel messages, inspect conversation threads, and send messages.',
      status: 'AVAILABLE',
      transport: 'HTTPS / REST API MCP Provider',
    },
  ]

  res.json({ servers })
}

export async function listTools(req: AuthenticatedRequest, res: Response): Promise<void> {
  const workspaceId = req.workspaceId!
  const tools = await mcpService.getAvailableTools(workspaceId)

  // Map into clean API response format
  const formatted = tools.map((t) => ({
    name: t.name,
    server: t.serverName,
    description: t.description,
    isMutating: t.isMutating || false,
    schema: t.inputSchema,
  }))

  res.json({
    total: formatted.length,
    tools: formatted,
  })
}

export async function executeTool(req: AuthenticatedRequest, res: Response): Promise<void> {
  const workspaceId = req.workspaceId!
  const { toolName, arguments: args } = req.body

  if (!toolName) {
    res.status(400).json({ error: 'toolName is required' })
    return
  }

  const toolDef = MCP_TOOL_DEFINITIONS[toolName]
  if (!toolDef) {
    res.status(404).json({ error: `Tool ${toolName} not found` })
    return
  }

  const result = await mcpService.executeTool(workspaceId, toolName, args || {})
  res.json({ result })
}
