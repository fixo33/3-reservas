export interface SecurityValidationResult {
  isValid: boolean
  errors: string[]
  warnings: string[]
}

export interface IframeSecurityConfig {
  allowedOrigins: string[]
  allowedDomains: string[]
  sandboxPermissions: string[]
  enablePostMessage: boolean
  maxMessageSize: number
  trustedSources: string[]
}

const DEFAULT_SANDBOX_PERMISSIONS = [
  'allow-same-origin',
  'allow-scripts',
  'allow-forms',
  'allow-popups',
  'allow-popups-to-escape-sandbox'
]

const DANGEROUS_PERMISSIONS = [
  'allow-modals',
  'allow-orientation-lock',
  'allow-pointer-lock',
  'allow-presentation',
  'allow-top-navigation'
]

export function validateOrigin(origin: string, allowedOrigins: string[]): boolean {
  if (!origin || !allowedOrigins.length) {
    return false
  }

  return allowedOrigins.some(allowed => {
    // Exact match
    if (allowed === origin) return true

    // Wildcard subdomain match (e.g., *.example.com)
    if (allowed.startsWith('*.')) {
      const domain = allowed.slice(2)
      return origin.endsWith(`.${domain}`) || origin === domain
    }

    return false
  })
}

export function validatePostMessage(
  event: MessageEvent,
  config: IframeSecurityConfig
): SecurityValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  // Check if postMessage is enabled
  if (!config.enablePostMessage) {
    errors.push('PostMessage communication is disabled')
  }

  // Validate origin
  if (!validateOrigin(event.origin, config.allowedOrigins)) {
    errors.push(`Origin ${event.origin} is not in the allowed origins list`)
  }

  // Check message size
  const messageSize = JSON.stringify(event.data).length
  if (messageSize > config.maxMessageSize) {
    errors.push(`Message size ${messageSize} exceeds maximum allowed size ${config.maxMessageSize}`)
  }

  // Validate message structure
  if (typeof event.data !== 'object' || event.data === null) {
    warnings.push('Message data should be a valid object')
  }

  // Check for potentially dangerous data
  if (typeof event.data === 'object' && event.data !== null) {
    const dangerousKeys = ['eval', 'script', 'innerHTML', 'outerHTML']
    const hasUnsafeContent = dangerousKeys.some(key =>
      JSON.stringify(event.data).toLowerCase().includes(key)
    )

    if (hasUnsafeContent) {
      warnings.push('Message contains potentially unsafe content')
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  }
}

export function sanitizeSandboxPermissions(permissions: string[]): {
  sanitized: string[]
  removed: string[]
  warnings: string[]
} {
  const sanitized: string[] = []
  const removed: string[] = []
  const warnings: string[] = []

  permissions.forEach(permission => {
    if (DANGEROUS_PERMISSIONS.includes(permission)) {
      removed.push(permission)
      warnings.push(`Removed dangerous permission: ${permission}`)
    } else if (DEFAULT_SANDBOX_PERMISSIONS.includes(permission)) {
      sanitized.push(permission)
    } else {
      warnings.push(`Unknown permission: ${permission}`)
      sanitized.push(permission) // Allow unknown permissions but warn
    }
  })

  return {
    sanitized,
    removed,
    warnings
  }
}

export function generateCSPHeader(config: IframeSecurityConfig): string {
  const allowedDomains = config.allowedDomains.join(' ')

  return [
    "default-src 'self'",
    `frame-src 'self' ${allowedDomains}`,
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${allowedDomains}`,
    `connect-src 'self' ${allowedDomains}`,
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ')
}

export function validateIframeUrl(url: string, allowedDomains: string[]): SecurityValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  try {
    const urlObj = new URL(url)

    // Check protocol
    if (urlObj.protocol !== 'https:') {
      errors.push('Only HTTPS URLs are allowed for iframe sources')
    }

    // Check domain
    const domain = urlObj.hostname
    const isDomainAllowed = allowedDomains.some(allowed => {
      if (allowed.startsWith('*.')) {
        const baseDomain = allowed.slice(2)
        return domain.endsWith(`.${baseDomain}`) || domain === baseDomain
      }
      return domain === allowed
    })

    if (!isDomainAllowed) {
      errors.push(`Domain ${domain} is not in the allowed domains list`)
    }

    // Check for potentially dangerous parameters
    const searchParams = urlObj.searchParams
    const dangerousParams = ['eval', 'script', 'callback']
    dangerousParams.forEach(param => {
      if (searchParams.has(param)) {
        warnings.push(`URL contains potentially dangerous parameter: ${param}`)
      }
    })

  } catch (error) {
    errors.push('Invalid URL format')
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings
  }
}

export function createSecureMessageHandler(
  config: IframeSecurityConfig,
  onMessage: (data: any, event: MessageEvent) => void,
  onError?: (error: string, event: MessageEvent) => void
) {
  return (event: MessageEvent) => {
    const validation = validatePostMessage(event, config)

    if (!validation.isValid) {
      console.error('PostMessage validation failed:', validation.errors)
      onError?.(validation.errors.join(', '), event)
      return
    }

    if (validation.warnings.length > 0) {
      console.warn('PostMessage validation warnings:', validation.warnings)
    }

    onMessage(event.data, event)
  }
}

export function setupIframeSecurity(iframeElement: HTMLIFrameElement, config: IframeSecurityConfig): void {
  // Set sandbox attributes
  const { sanitized } = sanitizeSandboxPermissions(config.sandboxPermissions)
  iframeElement.setAttribute('sandbox', sanitized.join(' '))

  // Set other security attributes
  iframeElement.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin')
  iframeElement.setAttribute('loading', 'lazy')

  // Prevent iframe from accessing parent
  iframeElement.setAttribute('allow', 'encrypted-media; fullscreen')

  // Set CSP via meta tag (for supporting browsers)
  const csp = generateCSPHeader(config)
  iframeElement.setAttribute('csp', csp)
}

export const defaultSecurityConfig: IframeSecurityConfig = {
  allowedOrigins: [],
  allowedDomains: [],
  sandboxPermissions: DEFAULT_SANDBOX_PERMISSIONS,
  enablePostMessage: true,
  maxMessageSize: 10240, // 10KB
  trustedSources: []
}

// Utility to create a secure configuration for Chatwoot
export function createChatwootSecurityConfig(chatwootDomain: string): IframeSecurityConfig {
  return {
    ...defaultSecurityConfig,
    allowedOrigins: [chatwootDomain],
    allowedDomains: [chatwootDomain],
    trustedSources: [chatwootDomain]
  }
}