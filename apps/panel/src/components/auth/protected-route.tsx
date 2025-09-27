'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth, useHasPermission } from '@/lib/auth/hooks'
import type { UserRole, Permission } from '@reservas/shared-types'

interface ProtectedRouteProps {
  children: React.ReactNode
  requiredRole?: UserRole
  requiredPermission?: {
    resource: string
    action: Permission['action']
  }
  fallback?: React.ReactNode
  redirectTo?: string
}

export function ProtectedRoute({
  children,
  requiredRole,
  requiredPermission,
  fallback = null,
  redirectTo = '/auth/login'
}: ProtectedRouteProps) {
  const { isAuthenticated, loading, userProfile } = useAuth()
  const hasPermission = useHasPermission()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.push(redirectTo)
      return
    }

    if (!loading && isAuthenticated && userProfile) {
      // Check role requirement
      if (requiredRole && userProfile.role !== requiredRole) {
        router.push('/unauthorized')
        return
      }

      // Check permission requirement
      if (requiredPermission) {
        const hasRequiredPermission = hasPermission(
          requiredPermission.resource,
          requiredPermission.action
        )

        if (!hasRequiredPermission) {
          router.push('/unauthorized')
          return
        }
      }
    }
  }, [loading, isAuthenticated, userProfile, requiredRole, requiredPermission, router, redirectTo, hasPermission])

  // Show loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    )
  }

  // Not authenticated
  if (!isAuthenticated) {
    return fallback
  }

  // Check role requirement
  if (requiredRole && userProfile?.role !== requiredRole) {
    return fallback
  }

  // Check permission requirement
  if (requiredPermission) {
    const hasRequiredPermission = hasPermission(
      requiredPermission.resource,
      requiredPermission.action
    )

    if (!hasRequiredPermission) {
      return fallback
    }
  }

  return <>{children}</>
}

/**
 * Higher-order component for protecting pages
 */
export function withAuth<P extends object>(
  Component: React.ComponentType<P>,
  options?: Omit<ProtectedRouteProps, 'children'>
) {
  return function AuthenticatedComponent(props: P) {
    return (
      <ProtectedRoute {...options}>
        <Component {...props} />
      </ProtectedRoute>
    )
  }
}

/**
 * Component that shows content only if user has permission
 */
interface ConditionalRenderProps {
  children: React.ReactNode
  requiredRole?: UserRole
  requiredPermission?: {
    resource: string
    action: Permission['action']
  }
  fallback?: React.ReactNode
}

export function ConditionalRender({
  children,
  requiredRole,
  requiredPermission,
  fallback = null
}: ConditionalRenderProps) {
  const { userProfile } = useAuth()
  const hasPermission = useHasPermission()

  // Check role requirement
  if (requiredRole && userProfile?.role !== requiredRole) {
    return <>{fallback}</>
  }

  // Check permission requirement
  if (requiredPermission) {
    const hasRequiredPermission = hasPermission(
      requiredPermission.resource,
      requiredPermission.action
    )

    if (!hasRequiredPermission) {
      return <>{fallback}</>
    }
  }

  return <>{children}</>
}