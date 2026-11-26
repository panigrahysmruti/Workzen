import assert from 'assert'
import { encryptCredentials, decryptCredentials } from '../lib/crypto.js'
import { generateToken, verifyToken } from '../lib/jwt.js'
import { MCP_TOOL_DEFINITIONS } from '../services/mcp/mcpClient.service.js'
import { getAuthorizationUrl, OAUTH_CONFIGS } from '../services/integrations/oauth.service.js'

async function runTests() {
  console.log('🧪 Starting AI Personal Workspace Core Verification Tests...\n')

  // Test 1: AES-256-GCM Vault Encryption & Decryption
  console.log('1. Testing AES-256-GCM Cryptographic Vault...')
  const testPayload = {
    accessToken: 'ghp_secret_access_token_1234567890',
    refreshToken: 'refresh_secret_token_987654321',
    expiresIn: 3600,
  }
  const encrypted = encryptCredentials(testPayload)
  assert.ok(encrypted.includes(':'), 'Encrypted string must contain iv:tag:ciphertext format')
  assert.notStrictEqual(encrypted, JSON.stringify(testPayload))

  const decrypted = decryptCredentials<typeof testPayload>(encrypted)
  assert.strictEqual(decrypted.accessToken, testPayload.accessToken)
  assert.strictEqual(decrypted.refreshToken, testPayload.refreshToken)
  assert.strictEqual(decrypted.expiresIn, testPayload.expiresIn)
  console.log('   ✅ AES-256-GCM Vault encryption/decryption passed.\n')

  // Test 2: JWT Generation & Verification
  console.log('2. Testing JWT Signing & Verification...')
  const token = generateToken({
    userId: 'user-uuid-1234',
    email: 'engineer@workspace.ai',
    role: 'OWNER',
  })
  assert.ok(typeof token === 'string' && token.length > 20)

  const verified = verifyToken(token)
  assert.strictEqual(verified.userId, 'user-uuid-1234')
  assert.strictEqual(verified.email, 'engineer@workspace.ai')
  console.log('   ✅ JWT token verification passed.\n')

  // Test 3: MCP Tool Definitions & Human-In-The-Loop Markings
  console.log('3. Testing Model Context Protocol (MCP) Tool Registries...')
  const toolNames = Object.keys(MCP_TOOL_DEFINITIONS)
  assert.ok(toolNames.length >= 8, 'Expected at least 8 MCP tools registered')

  // Verify GitHub tools
  assert.ok(MCP_TOOL_DEFINITIONS['github_list_repositories'])
  assert.strictEqual(MCP_TOOL_DEFINITIONS['github_list_repositories'].isMutating, false)
  assert.ok(MCP_TOOL_DEFINITIONS['github_create_issue'])
  assert.strictEqual(MCP_TOOL_DEFINITIONS['github_create_issue'].isMutating, true, 'Write tool must require HITL approval')

  // Verify Slack tools
  assert.ok(MCP_TOOL_DEFINITIONS['slack_search_messages'])
  assert.strictEqual(MCP_TOOL_DEFINITIONS['slack_search_messages'].isMutating, false)
  assert.ok(MCP_TOOL_DEFINITIONS['slack_post_message'])
  assert.strictEqual(MCP_TOOL_DEFINITIONS['slack_post_message'].isMutating, true, 'Posting message must require HITL approval')

  // Verify Google Drive tools
  assert.ok(MCP_TOOL_DEFINITIONS['drive_search_files'])
  assert.ok(MCP_TOOL_DEFINITIONS['drive_read_file'])
  console.log(`   ✅ ${toolNames.length} MCP tools correctly mapped and safety-flagged.\n`)

  // Test 4: OAuth Provider Scopes & Configurations
  console.log('4. Testing OAuth Providers & Scopes...')
  assert.ok(OAUTH_CONFIGS.GITHUB.scopes.includes('repo'))
  assert.ok(OAUTH_CONFIGS.GOOGLE_DRIVE.scopes.some(s => s.includes('drive')))
  assert.ok(OAUTH_CONFIGS.SLACK.scopes.includes('chat:write'))
  console.log('   ✅ OAuth provider configurations validated.\n')

  console.log('🎉 ALL CORE LOGIC VERIFICATION TESTS PASSED!\n')
}

runTests().catch((err) => {
  console.error('❌ Verification test failed:', err)
  process.exit(1)
})
