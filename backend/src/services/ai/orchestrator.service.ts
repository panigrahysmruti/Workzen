import { prisma } from '../../lib/prisma.js'
import { geminiProvider } from './geminiProvider.service.js'
import { mcpService, MCP_TOOL_DEFINITIONS } from '../mcp/mcpClient.service.js'
import { emitWorkspaceEvent } from '../socket/socket.service.js'

interface OrchestrationOptions {
  workspaceId: string
  userId: string
  conversationId: string
  userPrompt: string
}

export class AIOrchestrator {
  /**
   * Processes a user chat message through the multi-step MCP tool loop.
   */
  async processUserMessage(options: OrchestrationOptions): Promise<{
    assistantMessage: any
    toolExecutions: any[]
    requiresApproval: boolean
    approvalData?: any
  }> {
    const { workspaceId, userId, conversationId, userPrompt } = options

    // 1. Record User Message
    const userMessage = await prisma.message.create({
      data: {
        conversationId,
        role: 'USER',
        content: userPrompt,
      },
    })

    // 2. Discover available MCP tools based on active workspace integrations
    const availableTools = await mcpService.getAvailableTools(workspaceId)
    const geminiTools = geminiProvider.formatMCPToolsForGemini(availableTools)

    // Check if Gemini is configured
    if (!geminiProvider.isConfigured()) {
      const fallbackResponse = `Gemini API key is not configured. To enable full AI tool calling and orchestration, please add GEMINI_API_KEY to your backend .env file.
Connected tools detected in workspace: ${availableTools.map(t => t.name).join(', ') || 'None (connect GitHub, Google Drive, or Slack)'}`

      const assistantMessage = await prisma.message.create({
        data: {
          conversationId,
          role: 'ASSISTANT',
          content: fallbackResponse,
        },
      })

      return {
        assistantMessage,
        toolExecutions: [],
        requiresApproval: false,
      }
    }

    // 3. Load conversation history for context (last 10 messages)
    const history = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      take: 10,
    })

    const model = geminiProvider.getModel(geminiTools)

    // Format chat history for Gemini
    const chatSession = model.startChat({
      history: history.slice(0, -1).map((m) => ({
        role: m.role === 'USER' ? 'user' : 'model',
        parts: [{ text: m.content }],
      })),
    })

    // 4. Multi-step Tool Calling Loop
    const toolExecutions: any[] = []
    let currentPrompt = userPrompt
    let turns = 0
    const MAX_TURNS = 5
    let finalAssistantText = ''
    let awaitingApproval = false
    let pendingApprovalPayload: any = null

    emitWorkspaceEvent(workspaceId, 'ai_execution_started', {
      conversationId,
      prompt: userPrompt,
    })

    while (turns < MAX_TURNS) {
      turns++
      const result = await chatSession.sendMessage(currentPrompt)
      const response = await result.response

      const functionCalls = response.functionCalls()

      if (!functionCalls || functionCalls.length === 0) {
        // Model answered directly without further tool calls
        finalAssistantText = response.text()
        break
      }

      // Process requested tool call
      const call = functionCalls[0]
      const toolName = call.name
      const toolArgs = (call.args || {}) as Record<string, any>
      const toolDef = MCP_TOOL_DEFINITIONS[toolName]

      const startTime = Date.now()

      // Check if tool requires Human-In-The-Loop approval (Mutating actions)
      if (toolDef && toolDef.isMutating) {
        // Record pending execution in database
        const execution = await prisma.toolExecution.create({
          data: {
            workspaceId,
            conversationId,
            serverName: toolDef.serverName,
            toolName,
            arguments: toolArgs,
            status: 'AWAITING_APPROVAL',
            requiresApproval: true,
          },
        })

        awaitingApproval = true
        pendingApprovalPayload = {
          executionId: execution.id,
          serverName: toolDef.serverName,
          toolName,
          arguments: toolArgs,
        }

        finalAssistantText = `I have prepared the action **${toolName}** on **${toolDef.serverName.toUpperCase()}** with the requested parameters. Because this is a sensitive write operation, your approval is required before execution.`

        emitWorkspaceEvent(workspaceId, 'tool_approval_required', pendingApprovalPayload)
        toolExecutions.push(execution)
        break // Stop loop until user approves
      }

      // Read-only tool: execute automatically via MCP Service
      emitWorkspaceEvent(workspaceId, 'tool_execution_started', {
        serverName: toolDef?.serverName || 'mcp',
        toolName,
        arguments: toolArgs,
      })

      const execRecord = await prisma.toolExecution.create({
        data: {
          workspaceId,
          conversationId,
          serverName: toolDef?.serverName || 'mcp',
          toolName,
          arguments: toolArgs,
          status: 'RUNNING',
        },
      })

      const toolResult = await mcpService.executeTool(workspaceId, toolName, toolArgs)
      const durationMs = Date.now() - startTime

      await prisma.toolExecution.update({
        where: { id: execRecord.id },
        data: {
          status: toolResult.isError ? 'FAILED' : 'COMPLETED',
          result: toolResult as any,
          durationMs,
          error: toolResult.isError ? toolResult.content[0]?.text : null,
        },
      })

      toolExecutions.push(execRecord)

      emitWorkspaceEvent(workspaceId, 'tool_execution_completed', {
        executionId: execRecord.id,
        toolName,
        durationMs,
        isError: toolResult.isError,
      })

      // Send tool response back to Gemini session
      const toolResponseText = toolResult.content.map((c) => c.text).join('\n')
      const nextTurn = await chatSession.sendMessage([
        {
          functionResponse: {
            name: toolName,
            response: { output: toolResponseText },
          },
        },
      ])

      const nextRes = await nextTurn.response
      const nextCalls = nextRes.functionCalls()

      if (!nextCalls || nextCalls.length === 0) {
        finalAssistantText = nextRes.text()
        break
      }
    }

    // 5. Save final Assistant Message
    const assistantMessage = await prisma.message.create({
      data: {
        conversationId,
        role: 'ASSISTANT',
        content: finalAssistantText || 'Task completed.',
        toolCalls: toolExecutions.map((e) => ({
          id: e.id,
          name: e.toolName,
          arguments: e.arguments,
        })),
      },
    })

    emitWorkspaceEvent(workspaceId, 'ai_execution_finished', {
      conversationId,
      messageId: assistantMessage.id,
    })

    return {
      assistantMessage,
      toolExecutions,
      requiresApproval: awaitingApproval,
      approvalData: pendingApprovalPayload,
    }
  }

  /**
   * Resumes and executes an approved tool execution.
   */
  async executeApprovedTool(executionId: string, approvedByUserId: string) {
    const execution = await prisma.toolExecution.findUnique({
      where: { id: executionId },
    })

    if (!execution || execution.status !== 'AWAITING_APPROVAL') {
      throw new Error('Tool execution not found or not in awaiting approval state')
    }

    const startTime = Date.now()
    const toolResult = await mcpService.executeTool(
      execution.workspaceId,
      execution.toolName,
      execution.arguments as Record<string, any>
    )

    const durationMs = Date.now() - startTime

    const updated = await prisma.toolExecution.update({
      where: { id: executionId },
      data: {
        status: toolResult.isError ? 'FAILED' : 'COMPLETED',
        result: toolResult as any,
        approvedAt: new Date(),
        approvedById: approvedByUserId,
        durationMs,
        error: toolResult.isError ? toolResult.content[0]?.text : null,
      },
    })

    emitWorkspaceEvent(execution.workspaceId, 'tool_execution_completed', {
      executionId: updated.id,
      toolName: updated.toolName,
      status: updated.status,
      result: updated.result,
    })

    return updated
  }
}

export const aiOrchestrator = new AIOrchestrator()
