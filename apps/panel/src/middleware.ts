import { NextRequest, NextResponse } from 'next/server'
import { verifySupabaseJWT, isJWTExpired, extractUserRoleFromJWT } from '@/lib/auth/jwt-verification'

export async function middleware(req: NextRequest) {
  // Get JWT token from cookies or Authorization header
  const authToken = req.cookies.get('sb-access-token')?.value ||
                    req.headers.get('authorization')?.replace('Bearer ', '')

  // Define protected routes and their required roles
  const protectedRoutes = ['/dashboard', '/reservations', '/customers', '/users', '/reports', '/settings']
  const authRoutes = ['/auth/login']
  const adminOnlyRoutes = ['/users', '/settings']

  const isProtectedRoute = protectedRoutes.some(route =>
    req.nextUrl.pathname.startsWith(route) || req.nextUrl.pathname === '/'
  )
  const isAuthRoute = authRoutes.some(route => req.nextUrl.pathname.startsWith(route))
  const isAdminOnlyRoute = adminOnlyRoutes.some(route => req.nextUrl.pathname.startsWith(route))

  // Redirect to login if accessing protected route without auth token
  if (isProtectedRoute && !authToken) {
    const redirectUrl = new URL('/auth/login', req.url)
    redirectUrl.searchParams.set('redirectTo', req.nextUrl.pathname)
    return NextResponse.redirect(redirectUrl)
  }

  // If we have a token, verify it for protected routes
  if (authToken && isProtectedRoute) {
    try {
      // Quick expiration check first for performance
      if (isJWTExpired(authToken)) {
        const redirectUrl = new URL('/auth/login', req.url)
        redirectUrl.searchParams.set('redirectTo', req.nextUrl.pathname)
        redirectUrl.searchParams.set('error', 'session_expired')
        return NextResponse.redirect(redirectUrl)
      }

      // Full JWT verification for security
      const verification = await verifySupabaseJWT(authToken)

      if (!verification.isValid) {
        console.error('JWT verification failed:', verification.error)

        // If token is expired, redirect with appropriate message
        if (verification.isExpired) {
          const redirectUrl = new URL('/auth/login', req.url)
          redirectUrl.searchParams.set('redirectTo', req.nextUrl.pathname)
          redirectUrl.searchParams.set('error', 'session_expired')
          return NextResponse.redirect(redirectUrl)
        }

        // For other verification failures, redirect to login
        const redirectUrl = new URL('/auth/login', req.url)
        redirectUrl.searchParams.set('redirectTo', req.nextUrl.pathname)
        redirectUrl.searchParams.set('error', 'invalid_token')
        return NextResponse.redirect(redirectUrl)
      }

      // Check role-based access for admin-only routes
      if (isAdminOnlyRoute) {
        const userRole = extractUserRoleFromJWT(authToken)

        if (userRole !== 'admin') {
          return NextResponse.redirect(new URL('/unauthorized', req.url))
        }
      }

      // Extract user role safely without fallbacks
      const userRole = extractUserRoleFromJWT(authToken)

      // Block access if no valid role is found
      if (!userRole) {
        console.error('No valid role found in JWT token')
        const redirectUrl = new URL('/auth/login', req.url)
        redirectUrl.searchParams.set('redirectTo', req.nextUrl.pathname)
        redirectUrl.searchParams.set('error', 'invalid_role')
        return NextResponse.redirect(redirectUrl)
      }

      // Add user info to headers for downstream processing
      const response = NextResponse.next()
      response.headers.set('x-user-id', verification.payload?.sub || '')
      response.headers.set('x-user-email', verification.payload?.email || '')
      response.headers.set('x-user-role', userRole)

      return response

    } catch (error) {
      console.error('Middleware JWT verification error:', error)

      // On verification error, redirect to login
      const redirectUrl = new URL('/auth/login', req.url)
      redirectUrl.searchParams.set('redirectTo', req.nextUrl.pathname)
      redirectUrl.searchParams.set('error', 'verification_failed')
      return NextResponse.redirect(redirectUrl)
    }
  }

  // Redirect to dashboard if accessing auth routes with valid token
  if (isAuthRoute && authToken) {
    // Quick check if token is not expired
    if (!isJWTExpired(authToken)) {
      const redirectTo = req.nextUrl.searchParams.get('redirectTo') || '/'
      return NextResponse.redirect(new URL(redirectTo, req.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}