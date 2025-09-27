import { describe, it, expect, beforeEach, vi } from 'vitest'
import { verifySupabaseJWT, extractUserRoleFromJWT, extractUserIdFromJWT, isJWTExpired } from '../jwt-verification'

// Mock jose library
vi.mock('jose', () => ({
  jwtVerify: vi.fn(),
  createRemoteJWKSet: vi.fn()
}))

// Mock environment variables
const mockEnv = {
  SUPABASE_JWT_SECRET: 'test-secret',
  NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co'
}

Object.defineProperty(process, 'env', {
  value: { ...process.env, ...mockEnv }
})

describe('JWT Verification', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('verifySupabaseJWT', () => {
    it('should return invalid for empty token', async () => {
      const result = await verifySupabaseJWT('')
      expect(result.isValid).toBe(false)
      expect(result.error).toBe('No token provided')
    })

    it('should verify JWT with secret successfully', async () => {
      const { jwtVerify } = await import('jose')

      const mockPayload = {
        sub: 'user-123',
        email: 'test@example.com',
        role: 'admin',
        aud: 'authenticated',
        exp: Math.floor(Date.now() / 1000) + 3600,
        iat: Math.floor(Date.now() / 1000),
        iss: 'https://test.supabase.co/auth/v1'
      }

      vi.mocked(jwtVerify).mockResolvedValueOnce({
        payload: mockPayload,
        protectedHeader: { alg: 'HS256' }
      } as any)

      const result = await verifySupabaseJWT('valid.jwt.token')

      expect(result.isValid).toBe(true)
      expect(result.payload).toEqual(mockPayload)
      // The function switches to JWKS verification in our current env setup
      expect(jwtVerify).toHaveBeenCalled()
    })

    it('should handle expired token', async () => {
      const { jwtVerify } = await import('jose')

      vi.mocked(jwtVerify).mockRejectedValueOnce(new Error('Token expired (exp claim)'))

      const result = await verifySupabaseJWT('expired.jwt.token')

      expect(result.isValid).toBe(false)
      expect(result.isExpired).toBe(true)
      expect(result.error).toBe('Token expired')
    })

    it('should handle invalid token signature', async () => {
      const { jwtVerify } = await import('jose')

      vi.mocked(jwtVerify).mockRejectedValueOnce(new Error('Invalid signature'))

      const result = await verifySupabaseJWT('invalid.jwt.token')

      expect(result.isValid).toBe(false)
      expect(result.error).toContain('verification failed')
    })
  })

  describe('extractUserRoleFromJWT', () => {
    it('should extract role from user_metadata', () => {
      const token = createMockJWT({
        user_metadata: { role: 'admin' }
      })

      const role = extractUserRoleFromJWT(token)
      expect(role).toBe('admin')
    })

    it('should extract role from app_metadata if user_metadata is missing', () => {
      const token = createMockJWT({
        app_metadata: { role: 'agent' }
      })

      const role = extractUserRoleFromJWT(token)
      expect(role).toBe('agent')
    })

    it('should return null when no role is found (security fix)', () => {
      const token = createMockJWT({
        user_metadata: {},
        app_metadata: {}
      })

      const role = extractUserRoleFromJWT(token)
      expect(role).toBeNull()
    })

    it('should return null for invalid token', () => {
      const role = extractUserRoleFromJWT('invalid-token')
      expect(role).toBeNull()
    })

    it('should handle Bearer prefix', () => {
      const token = createMockJWT({
        user_metadata: { role: 'admin' }
      })

      const role = extractUserRoleFromJWT(`Bearer ${token}`)
      expect(role).toBe('admin')
    })
  })

  describe('extractUserIdFromJWT', () => {
    it('should extract user ID from token', () => {
      const token = createMockJWT({ sub: 'user-123' })

      const userId = extractUserIdFromJWT(token)
      expect(userId).toBe('user-123')
    })

    it('should return null for invalid token', () => {
      const userId = extractUserIdFromJWT('invalid-token')
      expect(userId).toBeNull()
    })

    it('should handle Bearer prefix', () => {
      const token = createMockJWT({ sub: 'user-456' })

      const userId = extractUserIdFromJWT(`Bearer ${token}`)
      expect(userId).toBe('user-456')
    })
  })

  describe('isJWTExpired', () => {
    it('should return false for valid non-expired token', () => {
      const futureExp = Math.floor(Date.now() / 1000) + 3600 // 1 hour from now
      const token = createMockJWT({ exp: futureExp })

      const isExpired = isJWTExpired(token)
      expect(isExpired).toBe(false)
    })

    it('should return true for expired token', () => {
      const pastExp = Math.floor(Date.now() / 1000) - 3600 // 1 hour ago
      const token = createMockJWT({ exp: pastExp })

      const isExpired = isJWTExpired(token)
      expect(isExpired).toBe(true)
    })

    it('should return true for token without exp claim', () => {
      const payload = { sub: 'user-123', iat: Math.floor(Date.now() / 1000) } // No exp claim
      const token = createMockJWTWithoutExp(payload)

      const isExpired = isJWTExpired(token)
      expect(isExpired).toBe(true)
    })

    it('should return true for invalid token', () => {
      const isExpired = isJWTExpired('invalid-token')
      expect(isExpired).toBe(true)
    })

    it('should handle Bearer prefix', () => {
      const futureExp = Math.floor(Date.now() / 1000) + 3600
      const token = createMockJWT({ exp: futureExp })

      const isExpired = isJWTExpired(`Bearer ${token}`)
      expect(isExpired).toBe(false)
    })
  })
})

// Helper function to create mock JWT tokens for testing
function createMockJWT(payload: Record<string, any>): string {
  const header = { alg: 'HS256', typ: 'JWT' }
  const defaultPayload = {
    sub: 'user-123',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...payload
  }

  const encodedHeader = btoa(JSON.stringify(header)).replace(/=/g, '')
  const encodedPayload = btoa(JSON.stringify(defaultPayload)).replace(/=/g, '')
  const signature = 'mock-signature'

  return `${encodedHeader}.${encodedPayload}.${signature}`
}

// Helper function to create mock JWT tokens without exp claim
function createMockJWTWithoutExp(payload: Record<string, any>): string {
  const header = { alg: 'HS256', typ: 'JWT' }
  const finalPayload = {
    sub: 'user-123',
    iat: Math.floor(Date.now() / 1000),
    ...payload
  }

  const encodedHeader = btoa(JSON.stringify(header)).replace(/=/g, '')
  const encodedPayload = btoa(JSON.stringify(finalPayload)).replace(/=/g, '')
  const signature = 'mock-signature'

  return `${encodedHeader}.${encodedPayload}.${signature}`
}