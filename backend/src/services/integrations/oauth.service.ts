import { env } from '../../config/env.js'

export interface OAuthProviderConfig {
  name: string
  authUrl: string
  tokenUrl: string
  clientId?: string
  clientSecret?: string
  callbackUrl: string
  scopes: string[]
}

export const OAUTH_CONFIGS: Record<string, OAuthProviderConfig> = {
  GITHUB: {
    name: 'GitHub',
    authUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    clientId: env.GITHUB_CLIENT_ID,
    clientSecret: env.GITHUB_CLIENT_SECRET,
    callbackUrl: env.GITHUB_CALLBACK_URL,
    scopes: ['repo', 'read:user', 'user:email'],
  },
  GOOGLE_DRIVE: {
    name: 'Google Drive',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
    callbackUrl: env.GOOGLE_CALLBACK_URL,
    scopes: [
      'https://www.googleapis.com/auth/drive.readonly',
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile',
    ],
  },
  SLACK: {
    name: 'Slack',
    authUrl: 'https://slack.com/oauth/v2/authorize',
    tokenUrl: 'https://slack.com/api/oauth.v2.access',
    clientId: env.SLACK_CLIENT_ID,
    clientSecret: env.SLACK_CLIENT_SECRET,
    callbackUrl: env.SLACK_CALLBACK_URL,
    scopes: [
      'channels:history',
      'channels:read',
      'chat:write',
      'groups:history',
      'im:history',
      'mpim:history',
      'search:read',
      'users:read',
    ],
  },
}

export function getAuthorizationUrl(providerKey: string, state: string): { url: string; configured: boolean; missingFields?: string[] } {
  const config = OAUTH_CONFIGS[providerKey.toUpperCase()]
  if (!config) {
    throw new Error(`Unsupported OAuth provider: ${providerKey}`)
  }

  const missing: string[] = []
  if (!config.clientId) missing.push(`${providerKey.toUpperCase()}_CLIENT_ID`)
  if (!config.clientSecret) missing.push(`${providerKey.toUpperCase()}_CLIENT_SECRET`)

  if (missing.length > 0) {
    return {
      url: '',
      configured: false,
      missingFields: missing,
    }
  }

  const params = new URLSearchParams()
  params.append('client_id', config.clientId!)
  params.append('redirect_uri', config.callbackUrl)
  params.append('state', state)

  if (providerKey.toUpperCase() === 'GOOGLE_DRIVE') {
    params.append('response_type', 'code')
    params.append('scope', config.scopes.join(' '))
    params.append('access_type', 'offline')
    params.append('prompt', 'consent')
  } else if (providerKey.toUpperCase() === 'GITHUB') {
    params.append('scope', config.scopes.join(','))
  } else if (providerKey.toUpperCase() === 'SLACK') {
    params.append('user_scope', config.scopes.join(','))
  }

  return {
    url: `${config.authUrl}?${params.toString()}`,
    configured: true,
  }
}

export async function exchangeOAuthCode(
  providerKey: string,
  code: string
): Promise<{ accessToken: string; refreshToken?: string; expiresIn?: number; accountIdentifier?: string; metadata?: any }> {
  const config = OAUTH_CONFIGS[providerKey.toUpperCase()]
  if (!config || !config.clientId || !config.clientSecret) {
    throw new Error(`OAuth credentials not configured for ${providerKey}`)
  }

  if (providerKey.toUpperCase() === 'GITHUB') {
    const res = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: config.callbackUrl,
      }),
    })

    const data: any = await res.json()
    if (data.error || !data.access_token) {
      throw new Error(data.error_description || data.error || 'Failed to exchange GitHub OAuth code')
    }

    const userRes = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${data.access_token}`,
        'User-Agent': 'AI-Personal-Workspace',
      },
    })
    const userJson: any = await userRes.json().catch(() => ({}))

    return {
      accessToken: data.access_token,
      accountIdentifier: userJson.login || 'GitHub User',
      metadata: {
        login: userJson.login,
        name: userJson.name,
        avatar_url: userJson.avatar_url,
      },
    }
  }

  if (providerKey.toUpperCase() === 'GOOGLE_DRIVE') {
    const bodyParams = new URLSearchParams()
    bodyParams.append('client_id', config.clientId)
    bodyParams.append('client_secret', config.clientSecret)
    bodyParams.append('code', code)
    bodyParams.append('grant_type', 'authorization_code')
    bodyParams.append('redirect_uri', config.callbackUrl)

    const res = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: bodyParams.toString(),
    })

    const data: any = await res.json()
    if (data.error || !data.access_token) {
      throw new Error(data.error_description || data.error || 'Failed to exchange Google OAuth code')
    }

    let email = 'Google Drive User'
    try {
      const userinfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${data.access_token}` },
      })
      const userinfo: any = await userinfoRes.json()
      if (userinfo && userinfo.email) email = userinfo.email
    } catch {}

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      accountIdentifier: email,
      metadata: { email },
    }
  }

  if (providerKey.toUpperCase() === 'SLACK') {
    const bodyParams = new URLSearchParams()
    bodyParams.append('client_id', config.clientId)
    bodyParams.append('client_secret', config.clientSecret)
    bodyParams.append('code', code)
    bodyParams.append('redirect_uri', config.callbackUrl)

    const res = await fetch(config.tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: bodyParams.toString(),
    })

    const data: any = await res.json()
    if (!data.ok) {
      throw new Error(data.error || 'Failed to exchange Slack OAuth code')
    }

    const token = data.authed_user?.access_token || data.access_token
    const teamName = data.team?.name || 'Slack Workspace'
    const userId = data.authed_user?.id || 'Slack User'

    return {
      accessToken: token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
      accountIdentifier: `${teamName} (${userId})`,
      metadata: {
        team: data.team,
        authed_user: data.authed_user,
      },
    }
  }

  throw new Error(`Unsupported provider: ${providerKey}`)
}
