import { describe, it, expect, beforeEach, vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'
import { middleware } from '../middleware'

// Mock the JWT verification functions
vi.mock('@/lib/auth/jwt-verification', () => ({
  verifySupabaseJWT: vi.fn(),
  isJWTExpired: vi.fn(),
  extractUserRoleFromJWT: vi.fn()
}))

// Mock NextResponse methods
vi.mock('next/server', async () => {
  const actual = await vi.importActual('next/server')
  return {
    ...actual,
    NextResponse: {
      redirect: vi.fn((url) => ({ redirect: url.toString() })),
      next: vi.fn(() => ({
        headers: new Map(),
        set: vi.fn()
      }))
    }
  }
})

describe('Middleware Security', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const createMockRequest = (pathname: string, token?: string, headers: Record<string, string> = {}) => {
    const cookies = new Map()
    if (token) {
      cookies.set('sb-access-token', { value: token })
    }

    return {
      nextUrl: { pathname, searchParams: new URLSearchParams() },
      url: `https://example.com${pathname}`,
      cookies: {
        get: (name: string) => cookies.get(name)
      },
      headers: {
        get: (name: string) => headers[name] || null
      }
    } as unknown as NextRequest
  }

  describe('Protected Route Access', () => {
    it('should redirect to login for protected routes without token', async () => {
      const req = createMockRequest('/dashboard')

      const result = await middleware(req)

      expect(NextResponse.redirect).toHaveBeenCalledWith(
        expect.stringContaining('/auth/login')
      )
    })

    it('should allow access to auth routes without token', async () => {
      const req = createMockRequest('/auth/login')

      const result = await middleware(req)

      expect(NextResponse.redirect).not.toHaveBeenCalled()
    })
  })

  describe('JWT Token Validation', () => {
    it('should redirect on expired token', async () => {
      const { isJWTExpired } = await import('@/lib/auth/jwt-verification')
      vi.mocked(isJWTExpired).mockReturnValue(true)

      const req = createMockRequest('/dashboard', 'expired-token')

      const result = await middleware(req)

      expect(NextResponse.redirect).toHaveBeenCalledWith(
        expect.stringContaining('/auth/login')
      )
    })

    it('should redirect on invalid JWT verification', async () => {
      const { verifySupabaseJWT, isJWTExpired } = await import('@/lib/auth/jwt-verification')

      vi.mocked(isJWTExpired).mockReturnValue(false)
      vi.mocked(verifySupabaseJWT).mockResolvedValue({
        isValid: false,
        error: 'Invalid signature'
      })

      const req = createMockRequest('/dashboard', 'invalid-token')

      const result = await middleware(req)

      expect(NextResponse.redirect).toHaveBeenCalledWith(
        expect.stringContaining('/auth/login')
      )
    })
  })

  describe('Role-Based Access Control (Security Fix)', () => {
    it('should block access when no role is found in JWT', async () => {
      const { verifySupabaseJWT, isJWTExpired, extractUserRoleFromJWT } = await import('@/lib/auth/jwt-verification')

      vi.mocked(isJWTExpired).mockReturnValue(false)
      vi.mocked(verifySupabaseJWT).mockResolvedValue({
        isValid: true,
        payload: { sub: 'user-123', email: 'test@example.com' }
      })
      // Critical security fix: no fallback to 'agent'
      vi.mocked(extractUserRoleFromJWT).mockReturnValue(null)

      const req = createMockRequest('/dashboard', 'valid-token')

      const result = await middleware(req)

      expect(NextResponse.redirect).toHaveBeenCalledWith(
        expect.stringContaining('/auth/login')
      )
    })

    it('should allow access with valid role', async () => {
      const { verifySupabaseJWT, isJWTExpired, extractUserRoleFromJWT } = await import('@/lib/auth/jwt-verification')

      vi.mocked(isJWTExpired).mockReturnValue(false)
      vi.mocked(verifySupabaseJWT).mockResolvedValue({
        isValid: true,
        payload: { sub: 'user-123', email: 'test@example.com' }
      })
      vi.mocked(extractUserRoleFromJWT).mockReturnValue('agent')

      const req = createMockRequest('/dashboard', 'valid-token')

      const result = await middleware(req)

      expect(NextResponse.redirect).not.toHaveBeenCalled()
      expect(NextResponse.next).toHaveBeenCalled()
    })

    it('should block non-admin users from admin-only routes', async () => {
      const { verifySupabaseJWT, isJWTExpired, extractUserRoleFromJWT } = await import('@/lib/auth/jwt-verification')

      vi.mocked(isJWTExpired).mockReturnValue(false)
      vi.mocked(verifySupabaseJWT).mockResolvedValue({
        isValid: true,
        payload: { sub: 'user-123', email: 'test@example.com' }
      })
      vi.mocked(extractUserRoleFromJWT).mockReturnValue('agent')

      const req = createMockRequest('/users', 'valid-token')

      const result = await middleware(req)

      expect(NextResponse.redirect).toHaveBeenCalledWith(
        expect.stringContaining('/unauthorized')
      )
    })

    it('should allow admin users to access admin-only routes', async () => {
      const { verifySupabaseJWT, isJWTExpired, extractUserRoleFromJWT } = await import('@/lib/auth/jwt-verification')

      vi.mocked(isJWTExpired).mockReturnValue(false)
      vi.mocked(verifySupabaseJWT).mockResolvedValue({
        isValid: true,
        payload: { sub: 'user-123', email: 'test@example.com' }
      })
      vi.mocked(extractUserRoleFromJWT).mockReturnValue('admin')

      const req = createMockRequest('/users', 'valid-token')

      const result = await middleware(req)

      expect(NextResponse.redirect).not.toHaveBeenCalled()
      expect(NextResponse.next).toHaveBeenCalled()
    })
  })

  describe('Authorization Header Support', () => {
    it('should extract token from Authorization header when cookie is missing', async () => {
      const { verifySupabaseJWT, isJWTExpired, extractUserRoleFromJWT } = await import('@/lib/auth/jwt-verification')

      vi.mocked(isJWTExpired).mockReturnValue(false)
      vi.mocked(verifySupabaseJWT).mockResolvedValue({
        isValid: true,
        payload: { sub: 'user-123', email: 'test@example.com' }
      })
      vi.mocked(extractUserRoleFromJWT).mockReturnValue('agent')

      const req = createMockRequest('/dashboard', undefined, {
        'authorization': 'Bearer valid-token'
      })

      const result = await middleware(req)

      expect(verifySupabaseJWT).toHaveBeenCalledWith('valid-token')
      expect(NextResponse.next).toHaveBeenCalled()
    })
  })

  describe('Error Handling', () => {
    it('should handle JWT verification errors gracefully', async () => {
      const { verifySupabaseJWT, isJWTExpired } = await import('@/lib/auth/jwt-verification')

      vi.mocked(isJWTExpired).mockReturnValue(false)
      vi.mocked(verifySupabaseJWT).mockRejectedValue(new Error('Verification failed'))

      const req = createMockRequest('/dashboard', 'problematic-token')

      const result = await middleware(req)

      expect(NextResponse.redirect).toHaveBeenCalledWith(
        expect.stringContaining('/auth/login')
      )
    })
  })

  describe('Response Headers', () => {
    it('should set correct user headers on successful authentication', async () => {
      const { verifySupabaseJWT, isJWTExpired, extractUserRoleFromJWT } = await import('@/lib/auth/jwt-verification')

      const mockResponse = {
        headers: {
          set: vi.fn()
        }
      }

      vi.mocked(NextResponse.next).mockReturnValue(mockResponse as any)
      vi.mocked(isJWTExpired).mockReturnValue(false)
      vi.mocked(verifySupabaseJWT).mockResolvedValue({
        isValid: true,
        payload: { sub: 'user-123', email: 'test@example.com' }
      })
      vi.mocked(extractUserRoleFromJWT).mockReturnValue('admin')

      const req = createMockRequest('/dashboard', 'valid-token')

      await middleware(req)

      expect(mockResponse.headers.set).toHaveBeenCalledWith('x-user-id', 'user-123')
      expect(mockResponse.headers.set).toHaveBeenCalledWith('x-user-email', 'test@example.com')
      expect(mockResponse.headers.set).toHaveBeenCalledWith('x-user-role', 'admin')
    })
  })
})