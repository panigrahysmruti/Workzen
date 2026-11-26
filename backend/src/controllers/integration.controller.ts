import { Response } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { encryptCredentials, decryptCredentials } from '../lib/crypto.js'
import { AuthenticatedRequest } from '../middleware/auth.js'
import { getAuthorizationUrl, exchangeOAuthCode, OAUTH_CONFIGS } from '../services/integrations/oauth.service.js'
import { IntegrationProvider } from '@prisma/client'

const manualTokenSchema = z.object({
  provider: z.enum(['GITHUB', 'GOOGLE_DRIVE', 'SLACK']),
  accessToken: z.string().min(5, 'Access token is required'),
  refreshToken: z.string().optional(),
  accountIdentifier: z.string().optional(),
})

export async function listIntegrations(req: AuthenticatedRequest, res: Response): Promise<void> {
  const workspaceId = req.workspaceId!

  const integrations = await prisma.integration.findMany({
    where: { workspaceId },
    select: {
      id: true,
      provider: true,
      status: true,
      scopes: true,
      accountIdentifier: true,
      metadata: true,
      expiresAt: true,
      lastConnectedAt: true,
      errorMessage: true,
      createdAt: true,
      updatedAt: true,
    },
  })

  const providers = ['GITHUB', 'GOOGLE_DRIVE', 'SLACK'] as const
  const results = providers.map((provider) => {
    const existing = integrations.find((i: any) => i.provider === provider)
    const config = OAUTH_CONFIGS[provider]
    const isOAuthConfigured = !!(config.clientId && config.clientSecret)

    return {
      provider,
      name: config.name,
      isConnected: existing?.status === 'CONNECTED',
      status: existing?.status || 'DISCONNECTED',
      accountIdentifier: existing?.accountIdentifier || null,
      scopes: existing?.scopes || config.scopes,
      metadata: existing?.metadata || null,
      lastConnectedAt: existing?.lastConnectedAt || null,
      errorMessage: existing?.errorMessage || null,
      isOAuthConfigured,
      requiredEnvVars: [
        `${provider}_CLIENT_ID`,
        `${provider}_CLIENT_SECRET`,
      ],
    }
  })

  res.json({ integrations: results })
}

export async function getConnectUrl(req: AuthenticatedRequest, res: Response): Promise<void> {
  const provider = (req.params.provider as string).toUpperCase()
  const workspaceId = req.workspaceId!
  const userId = req.user!.userId

  const statePayload = Buffer.from(
    JSON.stringify({ workspaceId, userId, provider, timestamp: Date.now() })
  ).toString('base64url')

  const { url, configured, missingFields } = getAuthorizationUrl(provider, statePayload)

  if (!configured) {
    res.status(400).json({
      error: `OAuth credentials for ${provider} are not configured in environment variables.`,
      missingFields,
      instruction: `Please set ${missingFields?.join(' and ')} in your backend .env file, or connect using a Personal Access Token / API Token directly.`,
    })
    return
  }

  res.json({ url })
}

export async function handleOAuthCallback(req: AuthenticatedRequest, res: Response): Promise<void> {
  const { code, state, error, error_description } = req.query as Record<string, string>

  if (error) {
    res.status(400).send(`OAuth Error: ${error_description || error}. You may close this window.`)
    return
  }

  if (!code || !state) {
    res.status(400).send('Invalid OAuth callback request. Missing code or state.')
    return
  }

  try {
    const decodedState = JSON.parse(Buffer.from(state, 'base64url').toString('utf8'))
    const { workspaceId, provider } = decodedState

    const tokenData = await exchangeOAuthCode(provider, code)

    const encryptedCredentials = encryptCredentials({
      accessToken: tokenData.accessToken,
      refreshToken: tokenData.refreshToken,
    })

    const expiresAt = tokenData.expiresIn
      ? new Date(Date.now() + tokenData.expiresIn * 1000)
      : null

    await prisma.integration.upsert({
      where: {
        workspaceId_provider: {
          workspaceId,
          provider: provider as IntegrationProvider,
        },
      },
      update: {
        status: 'CONNECTED',
        encryptedCredentials,
        accountIdentifier: tokenData.accountIdentifier,
        metadata: tokenData.metadata,
        expiresAt,
        lastConnectedAt: new Date(),
        errorMessage: null,
      },
      create: {
        workspaceId,
        provider: provider as IntegrationProvider,
        status: 'CONNECTED',
        encryptedCredentials,
        accountIdentifier: tokenData.accountIdentifier,
        metadata: tokenData.metadata,
        expiresAt,
        lastConnectedAt: new Date(),
        scopes: OAUTH_CONFIGS[provider].scopes,
      },
    })

    res.redirect(`${process.env.CLIENT_URL || 'http://localhost:5173'}/integrations?connected=${provider}`)
  } catch (err: any) {
    console.error('OAuth Callback processing failed:', err)
    res.status(500).send(`OAuth authorization failed: ${err.message}. You may close this window.`)
  }
}

export async function connectManualToken(req: AuthenticatedRequest, res: Response): Promise<void> {
  const workspaceId = req.workspaceId!
  const { provider, accessToken, refreshToken, accountIdentifier } = manualTokenSchema.parse(req.body)

  const encryptedCredentials = encryptCredentials({
    accessToken,
    refreshToken,
  })

  const integration = await prisma.integration.upsert({
    where: {
      workspaceId_provider: {
        workspaceId,
        provider: provider as IntegrationProvider,
      },
    },
    update: {
      status: 'CONNECTED',
      encryptedCredentials,
      accountIdentifier: accountIdentifier || `${provider} Direct Token`,
      lastConnectedAt: new Date(),
      errorMessage: null,
    },
    create: {
      workspaceId,
      provider: provider as IntegrationProvider,
      status: 'CONNECTED',
      encryptedCredentials,
      accountIdentifier: accountIdentifier || `${provider} Direct Token`,
      scopes: OAUTH_CONFIGS[provider]?.scopes || [],
      lastConnectedAt: new Date(),
    },
    select: {
      id: true,
      provider: true,
      status: true,
      accountIdentifier: true,
      lastConnectedAt: true,
    },
  })

  res.json({
    message: `${provider} connected successfully`,
    integration,
  })
}

export async function disconnectIntegration(req: AuthenticatedRequest, res: Response): Promise<void> {
  const workspaceId = req.workspaceId!
  const provider = (req.params.provider as string).toUpperCase() as IntegrationProvider

  const existing = await prisma.integration.findUnique({
    where: {
      workspaceId_provider: {
        workspaceId,
        provider,
      },
    },
  })

  if (!existing) {
    res.status(404).json({ error: `Integration for ${provider} not found` })
    return
  }

  await prisma.integration.update({
    where: { id: existing.id },
    data: {
      status: 'DISCONNECTED',
      encryptedCredentials: '',
      accountIdentifier: null,
      errorMessage: null,
    },
  })

  res.json({ message: `${provider} disconnected successfully` })
}
