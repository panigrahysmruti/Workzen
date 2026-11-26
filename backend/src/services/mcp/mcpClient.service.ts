import { MCPToolDefinition, MCPToolResult, ToolExecutionContext } from './types.js'
import { prisma } from '../../lib/prisma.js'
import { decryptCredentials } from '../../lib/crypto.js'

export const MCP_TOOL_DEFINITIONS: Record<string, MCPToolDefinition> = {
  // --- GITHUB MCP TOOLS ---
  'github_list_repositories': {
    name: 'github_list_repositories',
    description: 'List repositories accessible by the authenticated GitHub account.',
    serverName: 'github',
    isMutating: false,
    inputSchema: {
      type: 'object',
      properties: {
        visibility: { type: 'string', enum: ['all', 'public', 'private'], description: 'Repository visibility' },
        sort: { type: 'string', enum: ['created', 'updated', 'pushed', 'full_name'], description: 'Sort field' },
      },
    },
  },
  'github_get_recent_commits': {
    name: 'github_get_recent_commits',
    description: 'Retrieve recent git commits for a specific repository and author.',
    serverName: 'github',
    isMutating: false,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner (username or org)' },
        repo: { type: 'string', description: 'Repository name' },
        author: { type: 'string', description: 'Filter commits by author' },
        since: { type: 'string', description: 'ISO 8601 timestamp string to filter commits after' },
      },
      required: ['owner', 'repo'],
    },
  },
  'github_list_pull_requests': {
    name: 'github_list_pull_requests',
    description: 'List pull requests in a GitHub repository.',
    serverName: 'github',
    isMutating: false,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner' },
        repo: { type: 'string', description: 'Repository name' },
        state: { type: 'string', enum: ['open', 'closed', 'all'], description: 'State of PRs' },
      },
      required: ['owner', 'repo'],
    },
  },
  'github_search_issues': {
    name: 'github_search_issues',
    description: 'Search issues and pull requests in GitHub using search query syntax.',
    serverName: 'github',
    isMutating: false,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keywords, e.g. "bug in repo:owner/name state:open"' },
      },
      required: ['query'],
    },
  },
  'github_create_issue': {
    name: 'github_create_issue',
    description: 'Create a new issue in a GitHub repository. (Requires human approval)',
    serverName: 'github',
    isMutating: true,
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', description: 'Repository owner' },
        repo: { type: 'string', description: 'Repository name' },
        title: { type: 'string', description: 'Issue title' },
        body: { type: 'string', description: 'Issue markdown body / description' },
        labels: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional labels to apply',
        },
      },
      required: ['owner', 'repo', 'title', 'body'],
    },
  },

  // --- GOOGLE DRIVE MCP TOOLS ---
  'drive_search_files': {
    name: 'drive_search_files',
    description: 'Search files and folders in Google Drive by filename or query.',
    serverName: 'google-drive',
    isMutating: false,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search term or title' },
        mimeType: { type: 'string', description: 'Optional mimeType filter (e.g. application/vnd.google-apps.document)' },
      },
      required: ['query'],
    },
  },
  'drive_read_file': {
    name: 'drive_read_file',
    description: 'Read the contents or export text of a document from Google Drive.',
    serverName: 'google-drive',
    isMutating: false,
    inputSchema: {
      type: 'object',
      properties: {
        fileId: { type: 'string', description: 'The Google Drive file ID' },
      },
      required: ['fileId'],
    },
  },
  'drive_list_files': {
    name: 'drive_list_files',
    description: 'List recent files and folders in Google Drive.',
    serverName: 'google-drive',
    isMutating: false,
    inputSchema: {
      type: 'object',
      properties: {
        pageSize: { type: 'number', description: 'Max items to return (default 10)' },
      },
    },
  },

  // --- SLACK MCP TOOLS ---
  'slack_search_messages': {
    name: 'slack_search_messages',
    description: 'Search Slack messages across channels for keywords or bug reports.',
    serverName: 'slack',
    isMutating: false,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keywords, e.g. "bug in auth flow"' },
        count: { type: 'number', description: 'Max number of messages' },
      },
      required: ['query'],
    },
  },
  'slack_get_channel_history': {
    name: 'slack_get_channel_history',
    description: 'Retrieve conversation history and messages from a specific Slack channel.',
    serverName: 'slack',
    isMutating: false,
    inputSchema: {
      type: 'object',
      properties: {
        channelId: { type: 'string', description: 'Slack Channel ID' },
        limit: { type: 'number', description: 'Number of messages to retrieve (default 20)' },
      },
      required: ['channelId'],
    },
  },
  'slack_post_message': {
    name: 'slack_post_message',
    description: 'Send a message to a Slack channel. (Requires human approval)',
    serverName: 'slack',
    isMutating: true,
    inputSchema: {
      type: 'object',
      properties: {
        channel: { type: 'string', description: 'Channel name or ID' },
        text: { type: 'string', description: 'Message content' },
      },
      required: ['channel', 'text'],
    },
  },
}

export class MCPService {
  async getAvailableTools(workspaceId: string): Promise<MCPToolDefinition[]> {
    const integrations = await prisma.integration.findMany({
      where: {
        workspaceId,
        status: 'CONNECTED',
      },
    })

    const connectedProviders = new Set(integrations.map((i) => i.provider))
    const tools: MCPToolDefinition[] = []

    for (const [toolName, def] of Object.entries(MCP_TOOL_DEFINITIONS)) {
      if (def.serverName === 'github' && connectedProviders.has('GITHUB')) {
        tools.push(def)
      } else if (def.serverName === 'google-drive' && connectedProviders.has('GOOGLE_DRIVE')) {
        tools.push(def)
      } else if (def.serverName === 'slack' && connectedProviders.has('SLACK')) {
        tools.push(def)
      }
    }

    return tools
  }

  async executeTool(
    workspaceId: string,
    toolName: string,
    args: Record<string, any>
  ): Promise<MCPToolResult> {
    const toolDef = MCP_TOOL_DEFINITIONS[toolName]
    if (!toolDef) {
      throw new Error(`MCP Tool '${toolName}' is not recognized.`)
    }

    const providerMap: Record<string, 'GITHUB' | 'GOOGLE_DRIVE' | 'SLACK'> = {
      github: 'GITHUB',
      'google-drive': 'GOOGLE_DRIVE',
      slack: 'SLACK',
    }

    const provider = providerMap[toolDef.serverName]
    const integration = await prisma.integration.findUnique({
      where: {
        workspaceId_provider: {
          workspaceId,
          provider,
        },
      },
    })

    if (!integration || integration.status !== 'CONNECTED' || !integration.encryptedCredentials) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: `Cannot execute tool '${toolName}': ${toolDef.serverName} integration is not connected in this workspace. Please connect it in the Integrations tab.`,
          },
        ],
      }
    }

    const credentials = decryptCredentials<{ accessToken: string; refreshToken?: string }>(
      integration.encryptedCredentials
    )

    try {
      if (toolDef.serverName === 'github') {
        return await this.executeGitHubTool(toolName, args, credentials.accessToken)
      } else if (toolDef.serverName === 'google-drive') {
        return await this.executeGoogleDriveTool(toolName, args, credentials.accessToken)
      } else if (toolDef.serverName === 'slack') {
        return await this.executeSlackTool(toolName, args, credentials.accessToken)
      }
    } catch (err: any) {
      console.error(`MCP Tool Execution error (${toolName}):`, err)
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: `Tool execution failed: ${err.message}`,
          },
        ],
      }
    }

    return {
      isError: true,
      content: [{ type: 'text', text: `Execution handler not found for ${toolName}` }],
    }
  }

  private async executeGitHubTool(
    toolName: string,
    args: Record<string, any>,
    token: string
  ): Promise<MCPToolResult> {
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': 'AI-Personal-Workspace',
    }

    if (toolName === 'github_list_repositories') {
      const res = await fetch(`https://api.github.com/user/repos?per_page=15&sort=${args.sort || 'updated'}`, { headers })
      const data: any = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to list repos')

      const repos = (data as any[]).map((r) => ({
        name: r.name,
        full_name: r.full_name,
        private: r.private,
        description: r.description,
        html_url: r.html_url,
        updated_at: r.updated_at,
        open_issues_count: r.open_issues_count,
      }))

      return {
        content: [{ type: 'text', text: JSON.stringify(repos, null, 2) }],
      }
    }

    if (toolName === 'github_get_recent_commits') {
      let url = `https://api.github.com/repos/${args.owner}/${args.repo}/commits?per_page=10`
      if (args.author) url += `&author=${encodeURIComponent(args.author)}`
      if (args.since) url += `&since=${encodeURIComponent(args.since)}`

      const res = await fetch(url, { headers })
      const data: any = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to get commits')

      const commits = (data as any[]).map((c) => ({
        sha: c.sha.substring(0, 7),
        message: c.commit.message,
        author: c.commit.author.name,
        date: c.commit.author.date,
        url: c.html_url,
      }))

      return {
        content: [{ type: 'text', text: JSON.stringify(commits, null, 2) }],
      }
    }

    if (toolName === 'github_list_pull_requests') {
      const state = args.state || 'open'
      const res = await fetch(`https://api.github.com/repos/${args.owner}/${args.repo}/pulls?state=${state}&per_page=10`, { headers })
      const data: any = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to get pull requests')

      const prs = (data as any[]).map((pr) => ({
        number: pr.number,
        title: pr.title,
        state: pr.state,
        user: pr.user.login,
        created_at: pr.created_at,
        html_url: pr.html_url,
      }))

      return {
        content: [{ type: 'text', text: JSON.stringify(prs, null, 2) }],
      }
    }

    if (toolName === 'github_search_issues') {
      const res = await fetch(`https://api.github.com/search/issues?q=${encodeURIComponent(args.query)}&per_page=10`, { headers })
      const data: any = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to search issues')

      const items = (data.items || []).map((i: any) => ({
        title: i.title,
        number: i.number,
        state: i.state,
        html_url: i.html_url,
        body: i.body ? i.body.substring(0, 200) + '...' : '',
      }))

      return {
        content: [{ type: 'text', text: JSON.stringify(items, null, 2) }],
      }
    }

    if (toolName === 'github_create_issue') {
      const res = await fetch(`https://api.github.com/repos/${args.owner}/${args.repo}/issues`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: args.title,
          body: args.body,
          labels: args.labels || [],
        }),
      })

      const data: any = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to create GitHub issue')

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                success: true,
                issue_number: data.number,
                title: data.title,
                url: data.html_url,
                created_at: data.created_at,
              },
              null,
              2
            ),
          },
        ],
      }
    }

    throw new Error(`Unhandled GitHub tool: ${toolName}`)
  }

  private async executeGoogleDriveTool(
    toolName: string,
    args: Record<string, any>,
    token: string
  ): Promise<MCPToolResult> {
    const headers = { Authorization: `Bearer ${token}` }

    if (toolName === 'drive_search_files' || toolName === 'drive_list_files') {
      let q = "trashed = false"
      if (args.query) q += ` and (name contains '${args.query}' or fullText contains '${args.query}')`
      if (args.mimeType) q += ` and mimeType = '${args.mimeType}'`

      const pageSize = args.pageSize || 10
      const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&pageSize=${pageSize}&fields=files(id,name,mimeType,modifiedTime,webViewLink,size)`

      const res = await fetch(url, { headers })
      const data: any = await res.json()
      if (!res.ok) throw new Error(data.error?.message || 'Failed to search Google Drive')

      return {
        content: [{ type: 'text', text: JSON.stringify(data.files || [], null, 2) }],
      }
    }

    if (toolName === 'drive_read_file') {
      const metaRes = await fetch(`https://www.googleapis.com/drive/v3/files/${args.fileId}?fields=id,name,mimeType`, { headers })
      const meta: any = await metaRes.json()
      if (!metaRes.ok) throw new Error(meta.error?.message || 'File not found')

      let textContent = ''
      if (meta.mimeType === 'application/vnd.google-apps.document') {
        const exportRes = await fetch(`https://www.googleapis.com/drive/v3/files/${args.fileId}/export?mimeType=text/plain`, { headers })
        textContent = await exportRes.text()
      } else {
        const downloadRes = await fetch(`https://www.googleapis.com/drive/v3/files/${args.fileId}?alt=media`, { headers })
        textContent = await downloadRes.text()
      }

      const safeContent = textContent.length > 4000 ? textContent.substring(0, 4000) + '\n...[Content truncated]' : textContent

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              id: meta.id,
              name: meta.name,
              mimeType: meta.mimeType,
              content: safeContent,
            }, null, 2),
          },
        ],
      }
    }

    throw new Error(`Unhandled Google Drive tool: ${toolName}`)
  }

  private async executeSlackTool(
    toolName: string,
    args: Record<string, any>,
    token: string
  ): Promise<MCPToolResult> {
    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=utf-8',
    }

    if (toolName === 'slack_search_messages') {
      const res = await fetch(`https://slack.com/api/search.messages?query=${encodeURIComponent(args.query)}&count=${args.count || 10}`, {
        headers,
      })
      const data: any = await res.json()
      if (!data.ok) throw new Error(data.error || 'Slack search failed')

      const matches = (data.messages?.matches || []).map((m: any) => ({
        channel: m.channel?.name || m.channel?.id,
        username: m.username,
        text: m.text,
        permalink: m.permalink,
        ts: m.ts,
      }))

      return {
        content: [{ type: 'text', text: JSON.stringify(matches, null, 2) }],
      }
    }

    if (toolName === 'slack_get_channel_history') {
      const res = await fetch(`https://slack.com/api/conversations.history?channel=${args.channelId}&limit=${args.limit || 15}`, {
        headers,
      })
      const data: any = await res.json()
      if (!data.ok) throw new Error(data.error || 'Failed to get Slack conversation history')

      const messages = (data.messages || []).map((m: any) => ({
        user: m.user,
        text: m.text,
        ts: m.ts,
      }))

      return {
        content: [{ type: 'text', text: JSON.stringify(messages, null, 2) }],
      }
    }

    if (toolName === 'slack_post_message') {
      const res = await fetch('https://slack.com/api/chat.postMessage', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          channel: args.channel,
          text: args.text,
        }),
      })
      const data: any = await res.json()
      if (!data.ok) throw new Error(data.error || 'Failed to post message to Slack')

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              channel: data.channel,
              ts: data.ts,
              message: data.message?.text,
            }, null, 2),
          },
        ],
      }
    }

    throw new Error(`Unhandled Slack tool: ${toolName}`)
  }
}

export const mcpService = new MCPService()
