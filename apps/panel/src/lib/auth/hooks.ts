import { useAuthStore } from '@/stores/auth'
import type { UserRole, Permission } from '@reservas/shared-types'

/**
 * Hook to get the current user's role
 */
export function useRole(): UserRole | null {
  return useAuthStore((state) => state.getUserRole())
}

/**
 * Hook to get all permissions for the current user
 */
export function usePermissions(): Permission[] {
  return useAuthStore((state) => state.permissions)
}

/**
 * Hook to check if user has a specific permission
 */
export function useHasPermission() {
  const hasPermission = useAuthStore((state) => state.hasPermission)

  return (resource: string, action: Permission['action']): boolean => {
    return hasPermission(resource, action)
  }
}

/**
 * Hook to check if user is an admin
 */
export function useIsAdmin(): boolean {
  const role = useRole()
  return role === 'admin'
}

/**
 * Hook to check if user is an agent
 */
export function useIsAgent(): boolean {
  const role = useRole()
  return role === 'agent'
}

/**
 * Hook to get current user profile
 */
export function useUserProfile() {
  return useAuthStore((state) => state.userProfile)
}

/**
 * Hook to check authentication status
 */
export function useAuth() {
  const user = useAuthStore((state) => state.user)
  const userProfile = useAuthStore((state) => state.userProfile)
  const session = useAuthStore((state) => state.session)
  const loading = useAuthStore((state) => state.loading)
  const signIn = useAuthStore((state) => state.signIn)
  const signOut = useAuthStore((state) => state.signOut)
  const initialize = useAuthStore((state) => state.initialize)

  return {
    user,
    userProfile,
    session,
    loading,
    isAuthenticated: !!user && !!session,
    signIn,
    signOut,
    initialize,
  }
}

/**
 * Hook to get comprehensive permission checking utilities
 */
export function usePermissionCheck() {
  const hasPermission = useHasPermission()
  const isAdmin = useIsAdmin()
  const isAgent = useIsAgent()

  return {
    // Resource-specific permission checks
    canCreateReservations: () => hasPermission('reservations', 'create'),
    canReadReservations: () => hasPermission('reservations', 'read'),
    canUpdateReservations: () => hasPermission('reservations', 'update'),
    canDeleteReservations: () => hasPermission('reservations', 'delete'),

    canCreateCustomers: () => hasPermission('customers', 'create'),
    canReadCustomers: () => hasPermission('customers', 'read'),
    canUpdateCustomers: () => hasPermission('customers', 'update'),
    canDeleteCustomers: () => hasPermission('customers', 'delete'),

    canManageUsers: () => hasPermission('users', 'read'),
    canReadReports: () => hasPermission('reports', 'read'),
    canManageSettings: () => hasPermission('settings', 'update'),

    // Role checks
    isAdmin,
    isAgent,

    // Generic permission check
    hasPermission,
  }
}