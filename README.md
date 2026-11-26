# AI Personal Workspace

A production-quality, full-stack AI application acting as a centralized AI-powered productivity workspace. Users connect external SaaS ecosystems—including **GitHub**, **Google Drive**, and **Slack**—and interact with them seamlessly through a single conversational AI assistant orchestrated via **Model Context Protocol (MCP)** and **Google Gemini**.

---

## 🌟 Key Features

1. **Model Context Protocol (MCP) Integration**:
   - Official MCP SDK architecture with dynamic tool discovery and schema generation.
   - Dynamic tool catalog exposing GitHub, Google Drive, and Slack endpoints.
   - Dynamic conversion of MCP schemas into Google Gemini Function Calling declarations.

2. **AI Orchestrator with Multi-Step Workflows**:
   - Powered by Gemini (`gemini-1.5-flash`).
   - Context-aware multi-turn loop supporting tool chaining (e.g. read Slack discussion -> extract bug -> draft GitHub issue).

3. **Human-In-The-Loop (HITL) Security Gates**:
   - Write/mutating operations (e.g., `github_create_issue`, `slack_post_message`) require mandatory user confirmation.
   - Real-time notification over WebSockets with structured approval cards displaying exact parameters before dispatch.

4. **Integration Vault & OAuth Lifecycle**:
   - Support for GitHub, Google Drive, and Slack OAuth 2.0 flows.
   - Optional Direct Token authentication (Personal Access Tokens / Bot Tokens) for quick local development.
   - AES-256-GCM encryption at rest for all stored credentials.

5. **Background Processing & Queuing**:
   - BullMQ integration backed by Redis (with built-in resilient async fallback for local setups without Redis).
   - Pre-configured multi-step workflow automations (Daily Developer Report, Bug-to-Issue Tracker, Project Spec Aggregator).

6. **Full-Stack SaaS Architecture**:
   - Modern React 18 + Vite frontend with Tailwind CSS, Lucide icons, TanStack Query, and Zustand.
   - Express.js + TypeScript backend with Prisma ORM and PostgreSQL.
   - Real-time updates powered by Socket.IO.

---

## 🏗️ Architecture

```
                       +----------------------------------+
                       |     React 18 + Vite Frontend     |
                       |  (Tailwind + Lucide + Zustand)   |
                       +-----------------+----------------+
                                         |
                             REST APIs & Socket.IO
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
+--------------------+                                       +--------------------+
|  AI Orchestrator   |                                       | MCP Client Service |
|  - Gemini Provider |                                       | - MCP SDK Client   |
|  - Multi-step Loop | <--------- Tool Handshake ----------->| - GitHub MCP       |
|  - HITL Approval   |                                       | - Google Drive MCP |
+---------+----------+                                       | - Slack MCP        |
          |                                                  +--------------------+
          v
+--------------------+
| Data & Queues      |
| - PostgreSQL/Prisma|
| - BullMQ & Redis   |
| - AES-256 Vault    |
+--------------------+
```

---

## 📦 Project Structure

```
.
├── backend/
│   ├── prisma/
│   │   └── schema.prisma            # PostgreSQL Prisma schema (11 relational models)
│   ├── src/
│   │   ├── config/                  # Validated environment configuration (Zod)
│   │   ├── controllers/             # Auth, Workspace, Chat, Integrations, MCP, Approvals, Workflows, Activity
│   │   ├── lib/                     # Prisma singleton, AES-256 crypto vault, JWT helpers
│   │   ├── middleware/              # JWT auth and workspace multi-tenancy middleware
│   │   ├── routes/                  # Express REST routes
│   │   ├── services/
│   │   │   ├── ai/                  # Gemini provider & multi-step agent orchestrator
│   │   │   ├── integrations/        # OAuth 2.0 exchange & provider configs
│   │   │   ├── mcp/                 # MCP client, dynamic discovery & tool executors
│   │   │   ├── queue/               # BullMQ worker & async queue
│   │   │   └── socket/              # Socket.IO workspace broadcast dispatcher
│   │   ├── tests/                   # Core business logic verification tests
│   │   └── index.ts                 # Express & Socket.IO server entrypoint
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/layout/       # Sidebar, Navbar, DashboardLayout
│   │   ├── lib/                     # API fetch client & Socket.IO singleton
│   │   ├── pages/                   # Dashboard, Assistant, Integrations, Workflows, Activity, Settings, Login, Register
│   │   ├── stores/                  # Zustand authentication and workspace store
│   │   └── types/                   # Frontend TypeScript definitions
│   └── package.json
├── ARCHITECTURE.md                  # Detailed system architecture document
└── README.md
```

---

## ⚙️ Environment Variables

Create a `.env` file in `backend/` (or copy from `backend/.env.example`):

```bash
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# Database (PostgreSQL)
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ai_workspace?schema=public"

# Redis (BullMQ Queuing)
REDIS_URL="redis://localhost:6379"

# Security (32-character secrets)
JWT_SECRET="ai-personal-workspace-jwt-secret-key-production-ready-32-chars"
ENCRYPTION_KEY="0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"

# Google Gemini API
GEMINI_API_KEY="your-gemini-api-key"

# GitHub OAuth App
GITHUB_CLIENT_ID=""
GITHUB_CLIENT_SECRET=""
GITHUB_CALLBACK_URL="http://localhost:5000/api/integrations/github/callback"

# Google Cloud OAuth App (Drive)
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
GOOGLE_CALLBACK_URL="http://localhost:5000/api/integrations/google/callback"

# Slack OAuth App
SLACK_CLIENT_ID=""
SLACK_CLIENT_SECRET=""
SLACK_CALLBACK_URL="http://localhost:5000/api/integrations/slack/callback"
```

---

## 🚀 Quickstart Guide

### 1. Install Dependencies
```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

### 2. Generate Prisma Client & Migrate Database
```bash
# Generate Prisma Client
npm --prefix backend run prisma:generate

# Push schema to PostgreSQL database
npm --prefix backend run prisma:push
```

### 3. Run Core Verification Tests
```bash
npm test
```

### 4. Start Development Servers
In terminal 1 (Backend):
```bash
npm run dev:backend
```
In terminal 2 (Frontend):
```bash
npm run dev:frontend
```

Open your browser at `http://localhost:5173`.

---

## 🔌 Connecting Integrations

### Option A: Standard OAuth 2.0
Configure your Client ID & Client Secret in `backend/.env`, then click **Connect with OAuth** on the Integrations page.

### Option B: Direct Token / Personal Access Token
If OAuth apps are not yet registered, click **Connect via Direct Token** on any integration card:
- **GitHub**: Personal Access Token (`ghp_...`) with `repo` scope.
- **Google Drive**: Google OAuth Access Token (`ya29...`) with drive scope.
- **Slack**: Bot User OAuth Token (`xoxb-...`) with channel & message scopes.

All tokens are encrypted using AES-256-GCM before database persistence and decrypted only in memory during MCP tool invocation.
