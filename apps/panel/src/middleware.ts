import { NextRequest, NextResponse } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'
import { createServerClient } from '@supabase/ssr'
import { validateUserRole } from '@/lib/auth/role-validation'

export async function middleware(req: NextRequest) {
  // First, handle Supabase session management
  const supabaseResponse = await updateSession(req)

  // Create Supabase client to check authentication
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll()
        },
        setAll(cookiesToSet) {
          // Don't modify cookies in middleware
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  // Define protected routes and their required roles
  const protectedRoutes = ['/dashboard', '/reservations', '/customers', '/users', '/reports', '/settings']
  const authRoutes = ['/login']
  const adminOnlyRoutes = ['/users', '/settings']

  const isProtectedRoute = protectedRoutes.some(route =>
    req.nextUrl.pathname.startsWith(route) || req.nextUrl.pathname === '/'
  )
  const isAuthRoute = authRoutes.some(route => req.nextUrl.pathname.startsWith(route))
  const isAdminOnlyRoute = adminOnlyRoutes.some(route => req.nextUrl.pathname.startsWith(route))

  // Redirect to dashboard if accessing auth routes with valid user
  if (isAuthRoute && user) {
    const redirectTo = req.nextUrl.searchParams.get('redirectTo') || '/'
    const redirect = NextResponse.redirect(new URL(redirectTo, req.url))

    // Copy cookies from supabaseResponse
    supabaseResponse.cookies.getAll().forEach(cookie => {
      redirect.cookies.set(cookie.name, cookie.value, cookie)
    })

    return redirect
  }

  // Allow auth routes to pass through without authentication
  if (isAuthRoute && !user) {
    return supabaseResponse
  }

  // Redirect to login if accessing protected route without user
  if (isProtectedRoute && !user) {
    const redirectUrl = new URL('/login', req.url)
    redirectUrl.searchParams.set('redirectTo', req.nextUrl.pathname)
    return NextResponse.redirect(redirectUrl)
  }

  // If user is authenticated and accessing protected routes
  if (user && isProtectedRoute) {
    try {
      // Validate user role
      const roleValidation = validateUserRole(user)

      if (!roleValidation.isValid || !roleValidation.role) {
        console.error('Role validation failed:', roleValidation.auditLog)
        
        const redirectUrl = new URL('/login', req.url)
        redirectUrl.searchParams.set('redirectTo', req.nextUrl.pathname)
        redirectUrl.searchParams.set('error', 'invalid_role')
        return NextResponse.redirect(redirectUrl)
      }

      // Check role-based access for admin-only routes
      if (isAdminOnlyRoute && roleValidation.role !== 'admin') {
        const redirectUrl = new URL('/login', req.url)
        redirectUrl.searchParams.set('redirectTo', req.nextUrl.pathname)
        redirectUrl.searchParams.set('error', 'insufficient_permissions')
        return NextResponse.redirect(redirectUrl)
      }

      // Add user info to headers for downstream processing
      const response = NextResponse.next({
        request: {
          headers: new Headers(req.headers)
        }
      })
      
      response.headers.set('x-user-id', user.id)
      response.headers.set('x-user-email', user.email || '')
      response.headers.set('x-user-role', roleValidation.role)

      // Copy cookies from supabaseResponse
      supabaseResponse.cookies.getAll().forEach(cookie => {
        response.cookies.set(cookie.name, cookie.value, cookie)
      })

      return response

    } catch (error) {
      console.error('Middleware user validation error:', error)

      // On validation error, redirect to login
      const redirectUrl = new URL('/login', req.url)
      redirectUrl.searchParams.set('redirectTo', req.nextUrl.pathname)
      redirectUrl.searchParams.set('error', 'validation_failed')
      return NextResponse.redirect(redirectUrl)
    }
  }

  return supabaseResponse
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