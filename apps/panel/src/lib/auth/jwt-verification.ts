import { jwtVerify, createRemoteJWKSet } from 'jose'

// Supabase JWT public keys URL
const SUPABASE_JWT_SECRET = process.env.SUPABASE_JWT_SECRET
const SUPABASE_PROJECT_URL = process.env.NEXT_PUBLIC_SUPABASE_URL

interface JWTPayload {
  sub: string
  email?: string
  role?: string
  aud: string
  exp: number
  iat: number
  iss: string
  user_metadata?: Record<string, unknown>
  app_metadata?: Record<string, unknown>
}

interface TokenValidationResult {
  isValid: boolean
  payload?: JWTPayload
  error?: string
  isExpired?: boolean
}

/**
 * Verify JWT token issued by Supabase Auth
 */
export async function verifySupabaseJWT(token: string): Promise<TokenValidationResult> {
  try {
    if (!token) {
      return { isValid: false, error: 'No token provided' }
    }

    // Remove 'Bearer ' prefix if present
    const cleanToken = token.replace(/^Bearer\s+/, '')

    // If we have a JWT secret (for local development/testing)
    if (SUPABASE_JWT_SECRET) {
      try {
        const secret = new TextEncoder().encode(SUPABASE_JWT_SECRET)
        const { payload } = await jwtVerify(cleanToken, secret, {
          algorithms: ['HS256'],
        })

        return {
          isValid: true,
          payload: payload as JWTPayload,
        }
      } catch (error) {
        if (error instanceof Error && error.message.includes('exp')) {
          return { isValid: false, error: 'Token expired', isExpired: true }
        }
        return { isValid: false, error: `JWT verification failed: ${error}` }
      }
    }

    // For production, we should use Supabase's public keys (JWKS)
    if (SUPABASE_PROJECT_URL) {
      try {
        const jwksUrl = `${SUPABASE_PROJECT_URL}/auth/v1/jwks`
        const JWKS = createRemoteJWKSet(new URL(jwksUrl))

        const { payload } = await jwtVerify(cleanToken, JWKS, {
          issuer: `${SUPABASE_PROJECT_URL}/auth/v1`,
          audience: 'authenticated',
        })

        return {
          isValid: true,
          payload: payload as JWTPayload,
        }
      } catch (error) {
        if (error instanceof Error && error.message.includes('exp')) {
          return { isValid: false, error: 'Token expired', isExpired: true }
        }
        return { isValid: false, error: `JWKS verification failed: ${error}` }
      }
    }

    return { isValid: false, error: 'No JWT verification method configured' }

  } catch (error) {
    return { isValid: false, error: `Unexpected error: ${error}` }
  }
}

/**
 * Extract user ID from JWT token without full verification (for performance)
 * Use this only when you need quick access and will verify separately
 */
export function extractUserIdFromJWT(token: string): string | null {
  try {
    const cleanToken = token.replace(/^Bearer\s+/, '')
    const parts = cleanToken.split('.')

    if (parts.length !== 3) {
      return null
    }

    const payload = JSON.parse(atob(parts[1]))
    return payload.sub || null
  } catch {
    return null
  }
}

/**
 * Check if JWT is expired without full verification
 */
export function isJWTExpired(token: string): boolean {
  try {
    const cleanToken = token.replace(/^Bearer\s+/, '')
    const parts = cleanToken.split('.')

    if (parts.length !== 3) {
      return true
    }

    const payload = JSON.parse(atob(parts[1]))
    const now = Math.floor(Date.now() / 1000)

    return payload.exp ? payload.exp < now : true
  } catch {
    return true
  }
}

/**
 * Extract user role from JWT token
 * Returns null if no explicit role is found - no default fallback for security
 */
export function extractUserRoleFromJWT(token: string): string | null {
  try {
    const cleanToken = token.replace(/^Bearer\s+/, '')
    const parts = cleanToken.split('.')

    if (parts.length !== 3) {
      return null
    }

    const payload = JSON.parse(atob(parts[1]))
    return payload.user_metadata?.role || payload.app_metadata?.role || null
  } catch {
    return null
  }
}