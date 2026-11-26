# AI Personal Workspace — Technical Architecture & Implementation Plan

## 1. System Architecture Overview

AI Personal Workspace is a unified multi-agent productivity platform connecting external SaaS ecosystems (GitHub, Google Drive, Slack) through the Model Context Protocol (MCP) and orchestrated via Google Gemini.

```
                           +----------------------------------+
                           |     React 18 + Vite Frontend     |
                           |  (Tailwind + Shadcn/UI + Lucide) |
                           +-----------------+----------------+
                                             |
                                 REST APIs & WebSockets (Socket.IO)
                                             |
                                             v
                           +----------------------------------+
                           |      Express Backend (Node.js)    |
                           |   (TypeScript, Zod, JWT/Auth)    |
                           +--------+----------------+--------+
                                    |                |
             +----------------------+                +----------------------+
             |                                                              |
             v                                                              v
+------------------------+                                      +------------------------+
|  AI Orchestrator       |                                      | MCP Client Service     |
|  - Gemini Provider     |                                      | - MCP SDK Client       |
|  - Prompt Shielding    |                                      | - Dynamic Tool Reg.    |
|  - Multi-step Loops    |                                      | - Stdio / SSE Transp.  |
|  - HITL Approval Gate  | <-------- Tool Handshake ----------->| - GitHub MCP           |
+-----------+------------+                                      | - Google Drive MCP     |
            |                                                   | - Slack MCP            |
            v                                                   +------------------------+
+------------------------+
| Data & Task Execution  |
| - PostgreSQL & Prisma  |
| - BullMQ & Redis       |
| - AES-256-GCM Vault    |
+------------------------+
```

## 2. Core Modules & Responsibilities

1. **Authentication & Workspace Core**:
   - Multi-tenant workspace model with user isolation.
   - JWT-based authentication with bcrypt-hashed passwords.
   - Per-workspace RBAC and permissions.

2. **Integration Security Vault**:
   - Encrypted token storage at rest using AES-256-GCM with PBKDF2 salt and authentication tags.
   - OAuth 2.0 lifecycle management for GitHub, Google Drive, and Slack.
   - Automatic refresh token rotation and token expiration validation.

3. **MCP Integration Layer**:
   - Built on the official `@modelcontextprotocol/sdk`.
   - Dynamic schema discovery: queries available MCP servers on connect, extracts parameters in JSON-Schema format, and transforms them into Gemini-compatible Tool Declarations.
   - Safe tool execution sandbox with timeout control, input validation, and result formatting.

4. **AI Orchestrator with Human-In-The-Loop (HITL)**:
   - Built with Google Gemini API (`gemini-2.5-flash` or `gemini-1.5-pro`).
   - Context maintenance with database persistence.
   - Human-in-the-loop interception: mutating / write operations (e.g., `create_issue`, `send_message`, `delete_file`) pause execution, generate a structured approval payload, record status as `AWAITING_APPROVAL`, and emit real-time Socket.IO notifications.
   - Resumes execution upon user confirmation/rejection.
   - Prompt injection guardrails: treat external untrusted contents as data payloads, escaping command tokens.

5. **Background Queuing & Workflows**:
   - BullMQ queue processing backed by Redis (with in-memory fallback for local environments without Redis).
   - Multi-step composite workflows (e.g. Daily Developer Summary, Slack-to-GitHub Bug Tracker).
   - Real-time job progress broadcast over Socket.IO.

## 3. Database Schema (Prisma ORM)

Models:
- `User`: Base identity and credentials.
- `Workspace`: Personal workspace root.
- `WorkspaceMember`: User roles within a workspace.
- `Integration`: Connected SaaS accounts, encrypted credentials, provider-specific metadata.
- `Conversation`: Thread of interaction with the AI assistant.
- `Message`: Chat messages, role, content, tool call/response payloads.
- `ToolExecution`: Audit log of every tool execution, input arguments, approval status, duration, and output.
- `Workflow`: Saved automated multi-step templates.
- `WorkflowRun`: Execution history of workflows with step logs.
- `ScheduledTask`: Cron schedules for automated workflows.
- `AuditLog`: Security audit trails for integration access and permissions.

## 4. Environment Variables Specification

```bash
# Server Configuration
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# Database & Cache
DATABASE_URL="postgresql://user:password@localhost:5432/ai_workspace?schema=public"
REDIS_URL="redis://localhost:6379"

# Security & Encryption
JWT_SECRET="super-secret-jwt-key-min-32-chars-long"
ENCRYPTION_KEY="32-bytes-hex-or-string-for-aes-256-encryption"

# AI Provider
GEMINI_API_KEY="your-gemini-api-key"

# Integrations (OAuth)
# GitHub
GITHUB_CLIENT_ID=""
GITHUB_CLIENT_SECRET=""
GITHUB_CALLBACK_URL="http://localhost:5000/api/integrations/github/callback"

# Google Drive
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
GOOGLE_CALLBACK_URL="http://localhost:5000/api/integrations/google/callback"

# Slack
SLACK_CLIENT_ID=""
SLACK_CLIENT_SECRET=""
SLACK_CALLBACK_URL="http://localhost:5000/api/integrations/slack/callback"
```
