import { vi } from 'vitest'
import {
  validateOrigin,
  validatePostMessage,
  sanitizeSandboxPermissions,
  generateCSPHeader,
  validateIframeUrl,
  createSecureMessageHandler,
  setupIframeSecurity,
  createChatwootSecurityConfig
} from '../iframe-security'

describe('iframe-security', () => {
  describe('validateOrigin', () => {
    it('validates exact origin matches', () => {
      const allowedOrigins = ['https://example.com', 'https://app.example.com']

      expect(validateOrigin('https://example.com', allowedOrigins)).toBe(true)
      expect(validateOrigin('https://app.example.com', allowedOrigins)).toBe(true)
      expect(validateOrigin('https://malicious.com', allowedOrigins)).toBe(false)
    })

    it('validates wildcard subdomain matches', () => {
      const allowedOrigins = ['*.example.com']

      expect(validateOrigin('app.example.com', allowedOrigins)).toBe(true)
      expect(validateOrigin('api.example.com', allowedOrigins)).toBe(true)
      expect(validateOrigin('example.com', allowedOrigins)).toBe(true)
      expect(validateOrigin('malicious.com', allowedOrigins)).toBe(false)
      expect(validateOrigin('example.malicious.com', allowedOrigins)).toBe(false)
    })

    it('returns false for empty origins or allowed list', () => {
      expect(validateOrigin('', ['https://example.com'])).toBe(false)
      expect(validateOrigin('https://example.com', [])).toBe(false)
    })
  })

  describe('validatePostMessage', () => {
    const baseConfig = {
      allowedOrigins: ['https://example.com'],
      allowedDomains: ['example.com'],
      sandboxPermissions: ['allow-scripts'],
      enablePostMessage: true,
      maxMessageSize: 1024,
      trustedSources: ['https://example.com']
    }

    it('validates valid messages', () => {
      const event = {
        origin: 'https://example.com',
        data: { type: 'test', payload: 'small' }
      } as MessageEvent

      const result = validatePostMessage(event, baseConfig)

      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('rejects messages when postMessage is disabled', () => {
      const event = {
        origin: 'https://example.com',
        data: { type: 'test' }
      } as MessageEvent

      const config = { ...baseConfig, enablePostMessage: false }
      const result = validatePostMessage(event, config)

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('PostMessage communication is disabled')
    })

    it('rejects messages from unauthorized origins', () => {
      const event = {
        origin: 'https://malicious.com',
        data: { type: 'test' }
      } as MessageEvent

      const result = validatePostMessage(event, baseConfig)

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Origin https://malicious.com is not in the allowed origins list')
    })

    it('rejects oversized messages', () => {
      const largeData = { data: 'x'.repeat(2000) }
      const event = {
        origin: 'https://example.com',
        data: largeData
      } as MessageEvent

      const result = validatePostMessage(event, baseConfig)

      expect(result.isValid).toBe(false)
      expect(result.errors[0]).toContain('Message size')
    })

    it('warns about non-object data', () => {
      const event = {
        origin: 'https://example.com',
        data: 'string data'
      } as MessageEvent

      const result = validatePostMessage(event, baseConfig)

      expect(result.warnings).toContain('Message data should be a valid object')
    })

    it('warns about potentially unsafe content', () => {
      const event = {
        origin: 'https://example.com',
        data: { script: 'alert("xss")', eval: 'malicious()' }
      } as MessageEvent

      const result = validatePostMessage(event, baseConfig)

      expect(result.warnings).toContain('Message contains potentially unsafe content')
    })
  })

  describe('sanitizeSandboxPermissions', () => {
    it('removes dangerous permissions', () => {
      const permissions = ['allow-scripts', 'allow-top-navigation', 'allow-modals']
      const result = sanitizeSandboxPermissions(permissions)

      expect(result.sanitized).not.toContain('allow-top-navigation')
      expect(result.sanitized).not.toContain('allow-modals')
      expect(result.sanitized).toContain('allow-scripts')
      expect(result.removed).toContain('allow-top-navigation')
      expect(result.removed).toContain('allow-modals')
    })

    it('warns about unknown permissions', () => {
      const permissions = ['allow-scripts', 'allow-unknown']
      const result = sanitizeSandboxPermissions(permissions)

      expect(result.warnings).toContain('Unknown permission: allow-unknown')
      expect(result.sanitized).toContain('allow-unknown') // Still included but warned
    })

    it('keeps safe default permissions', () => {
      const permissions = ['allow-same-origin', 'allow-scripts', 'allow-forms']
      const result = sanitizeSandboxPermissions(permissions)

      expect(result.sanitized).toEqual(permissions)
      expect(result.removed).toHaveLength(0)
    })
  })

  describe('generateCSPHeader', () => {
    it('generates correct CSP header', () => {
      const config = {
        allowedOrigins: [],
        allowedDomains: ['example.com', 'api.example.com'],
        sandboxPermissions: [],
        enablePostMessage: true,
        maxMessageSize: 1024,
        trustedSources: []
      }

      const csp = generateCSPHeader(config)

      expect(csp).toContain("default-src 'self'")
      expect(csp).toContain("frame-src 'self' example.com api.example.com")
      expect(csp).toContain("object-src 'none'")
      expect(csp).toContain("base-uri 'self'")
    })
  })

  describe('validateIframeUrl', () => {
    const allowedDomains = ['example.com', '*.chatwoot.com']

    it('validates HTTPS URLs from allowed domains', () => {
      const result = validateIframeUrl('https://example.com/app', allowedDomains)

      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('validates wildcard domain matches', () => {
      const result = validateIframeUrl('https://app.chatwoot.com/dashboard', allowedDomains)

      expect(result.isValid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    it('rejects HTTP URLs', () => {
      const result = validateIframeUrl('http://example.com/app', allowedDomains)

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Only HTTPS URLs are allowed for iframe sources')
    })

    it('rejects URLs from unauthorized domains', () => {
      const result = validateIframeUrl('https://malicious.com/app', allowedDomains)

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Domain malicious.com is not in the allowed domains list')
    })

    it('warns about dangerous parameters', () => {
      const result = validateIframeUrl('https://example.com/app?eval=alert&callback=xss', allowedDomains)

      expect(result.warnings).toContain('URL contains potentially dangerous parameter: eval')
      expect(result.warnings).toContain('URL contains potentially dangerous parameter: callback')
    })

    it('rejects invalid URLs', () => {
      const result = validateIframeUrl('not-a-url', allowedDomains)

      expect(result.isValid).toBe(false)
      expect(result.errors).toContain('Invalid URL format')
    })
  })

  describe('createSecureMessageHandler', () => {
    const config = {
      allowedOrigins: ['https://example.com'],
      allowedDomains: ['example.com'],
      sandboxPermissions: ['allow-scripts'],
      enablePostMessage: true,
      maxMessageSize: 1024,
      trustedSources: ['https://example.com']
    }

    it('calls onMessage for valid messages', () => {
      const onMessage = vi.fn()
      const onError = vi.fn()
      const handler = createSecureMessageHandler(config, onMessage, onError)

      const event = {
        origin: 'https://example.com',
        data: { type: 'test' }
      } as MessageEvent

      handler(event)

      expect(onMessage).toHaveBeenCalledWith({ type: 'test' }, event)
      expect(onError).not.toHaveBeenCalled()
    })

    it('calls onError for invalid messages', () => {
      const onMessage = vi.fn()
      const onError = vi.fn()
      const handler = createSecureMessageHandler(config, onMessage, onError)

      const event = {
        origin: 'https://malicious.com',
        data: { type: 'test' }
      } as MessageEvent

      handler(event)

      expect(onMessage).not.toHaveBeenCalled()
      expect(onError).toHaveBeenCalledWith(
        expect.stringContaining('malicious.com is not in the allowed origins list'),
        event
      )
    })
  })

  describe('setupIframeSecurity', () => {
    let mockIframe: HTMLIFrameElement

    beforeEach(() => {
      mockIframe = {
        setAttribute: vi.fn()
      } as unknown as HTMLIFrameElement
    })

    it('sets security attributes correctly', () => {
      const config = {
        allowedOrigins: [],
        allowedDomains: ['example.com'],
        sandboxPermissions: ['allow-scripts', 'allow-forms'],
        enablePostMessage: true,
        maxMessageSize: 1024,
        trustedSources: []
      }

      setupIframeSecurity(mockIframe, config)

      expect(mockIframe.setAttribute).toHaveBeenCalledWith('sandbox', 'allow-scripts allow-forms')
      expect(mockIframe.setAttribute).toHaveBeenCalledWith('referrerpolicy', 'strict-origin-when-cross-origin')
      expect(mockIframe.setAttribute).toHaveBeenCalledWith('loading', 'lazy')
    })
  })

  describe('createChatwootSecurityConfig', () => {
    it('creates configuration for Chatwoot domain', () => {
      const config = createChatwootSecurityConfig('https://chatwoot.example.com')

      expect(config.allowedOrigins).toContain('https://chatwoot.example.com')
      expect(config.allowedDomains).toContain('https://chatwoot.example.com')
      expect(config.trustedSources).toContain('https://chatwoot.example.com')
      expect(config.enablePostMessage).toBe(true)
    })
  })
})