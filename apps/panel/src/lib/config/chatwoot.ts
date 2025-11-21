import type { ChatwootConfig } from '@/components/integrations/chatwoot-iframe'

export interface ChatwootEnvironmentConfig {
  baseUrl: string
  accountId: string
  accessToken?: string
  enablePostMessage: boolean
  allowedOrigins: string[]
  authMethod: 'basic' | 'oauth' | 'saml'
  timeout: number
}

export function isChatwootConfigured(): boolean {
  return !!(
    process.env.NEXT_PUBLIC_CHATWOOT_URL &&
    process.env.NEXT_PUBLIC_CHATWOOT_ACCOUNT_ID
  )
}

export function getChatwootConfig(): ChatwootEnvironmentConfig {
  const baseUrl = process.env.NEXT_PUBLIC_CHATWOOT_URL
  const accountId = process.env.NEXT_PUBLIC_CHATWOOT_ACCOUNT_ID
  const accessToken = process.env.NEXT_PUBLIC_CHATWOOT_ACCESS_TOKEN || process.env.CHATWOOT_ACCESS_TOKEN

  if (!baseUrl) {
    throw new Error('NEXT_PUBLIC_CHATWOOT_URL environment variable is required')
  }

  if (!accountId) {
    throw new Error('NEXT_PUBLIC_CHATWOOT_ACCOUNT_ID environment variable is required')
  }

  return {
    baseUrl: baseUrl.replace(/\/$/, ''), // Remove trailing slash
    accountId,
    accessToken,
    enablePostMessage: process.env.NEXT_PUBLIC_CHATWOOT_ENABLE_POSTMESSAGE === 'true',
    allowedOrigins: process.env.NEXT_PUBLIC_CHATWOOT_ALLOWED_ORIGINS?.split(',') || [baseUrl],
    authMethod: (process.env.CHATWOOT_AUTH_METHOD || process.env.NEXT_PUBLIC_CHATWOOT_AUTH_METHOD || 'basic') as 'basic' | 'oauth' | 'saml',
    timeout: parseInt(process.env.CHATWOOT_TIMEOUT || '30000', 10)
  }
}

export function buildChatwootUrl(config?: Partial<ChatwootEnvironmentConfig>): string {
  const fullConfig = { ...getChatwootConfig(), ...config }

  let url = `${fullConfig.baseUrl}/app/accounts/${fullConfig.accountId}`

  // Add basic auth parameters for temporary solution
  if (fullConfig.authMethod === 'basic' && fullConfig.accessToken) {
    const urlParams = new URLSearchParams({
      access_token: fullConfig.accessToken
    })
    url += `?${urlParams.toString()}`
  }

  return url
}

export function validateChatwootConfig(config: ChatwootEnvironmentConfig): {
  isValid: boolean
  errors: string[]
} {
  const errors: string[] = []

  if (!config.baseUrl) {
    errors.push('Base URL is required')
  } else if (!isValidUrl(config.baseUrl)) {
    errors.push('Base URL must be a valid HTTPS URL')
  }

  if (!config.accountId) {
    errors.push('Account ID is required')
  }

  if (config.authMethod === 'basic' && !config.accessToken) {
    errors.push('Access token is required for basic authentication')
  }

  if (config.timeout < 5000 || config.timeout > 60000) {
    errors.push('Timeout must be between 5000ms and 60000ms')
  }

  return {
    isValid: errors.length === 0,
    errors
  }
}

function isValidUrl(string: string): boolean {
  try {
    const url = new URL(string)
    return url.protocol === 'https:'
  } catch {
    return false
  }
}

// Security headers configuration for iframe
export function getChatwootSecurityHeaders() {
  if (!isChatwootConfigured()) {
    return {
      'Content-Security-Policy': `
        default-src 'self';
        frame-src 'self';
        script-src 'self' 'unsafe-inline' 'unsafe-eval';
        style-src 'self' 'unsafe-inline';
        img-src 'self' data: blob:;
        connect-src 'self';
        font-src 'self' data:;
      `.replace(/\s+/g, ' ').trim(),
      'X-Frame-Options': 'SAMEORIGIN',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    }
  }

  const config = getChatwootConfig()
  
  return {
    'Content-Security-Policy': `
      default-src 'self';
      frame-src 'self' ${config.baseUrl};
      script-src 'self' 'unsafe-inline' 'unsafe-eval';
      style-src 'self' 'unsafe-inline';
      img-src 'self' data: blob: ${config.baseUrl};
      connect-src 'self' ${config.baseUrl};
      font-src 'self' data:;
    `.replace(/\s+/g, ' ').trim(),
    'X-Frame-Options': 'SAMEORIGIN',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  }
}

// Default configuration for development
export const defaultChatwootConfig: Partial<ChatwootEnvironmentConfig> = {
  enablePostMessage: true,
  authMethod: 'basic',
  timeout: 30000
}