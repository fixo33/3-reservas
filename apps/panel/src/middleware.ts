import { NextRequest, NextResponse } from 'next/server'

export async function middleware(req: NextRequest) {
  // For now, we'll do basic route protection
  // In production, you might want to verify JWT tokens here
  const authToken = req.cookies.get('sb-access-token')?.value

  // Define protected routes
  const protectedRoutes = ['/dashboard', '/reservations', '/customers', '/users', '/reports', '/settings']
  const authRoutes = ['/auth/login']

  const isProtectedRoute = protectedRoutes.some(route =>
    req.nextUrl.pathname.startsWith(route) || req.nextUrl.pathname === '/'
  )
  const isAuthRoute = authRoutes.some(route => req.nextUrl.pathname.startsWith(route))

  // Redirect to login if accessing protected route without auth token
  if (isProtectedRoute && !authToken) {
    const redirectUrl = new URL('/auth/login', req.url)
    redirectUrl.searchParams.set('redirectTo', req.nextUrl.pathname)
    return NextResponse.redirect(redirectUrl)
  }

  // Redirect to dashboard if accessing auth routes with valid token
  if (isAuthRoute && authToken) {
    const redirectTo = req.nextUrl.searchParams.get('redirectTo') || '/'
    return NextResponse.redirect(new URL(redirectTo, req.url))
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