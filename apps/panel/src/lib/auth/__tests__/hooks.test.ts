import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  mockAuthStoreInitial,
  mockAuthStoreAuthenticated,
  mockAuthStoreAgent,
  mockUserProfile,
  mockAgentProfile,
} from '@/test/auth-utils'

// Mock the auth store
const mockUseAuthStore = vi.fn()
vi.mock('@/stores/auth', () => ({
  useAuthStore: mockUseAuthStore,
}))

// Import after mocks are set up
const {
  useRole,
  usePermissions,
  useHasPermission,
  useIsAdmin,
  useIsAgent,
  useUserProfile,
  useAuth,
  usePermissionCheck,
} = await import('../hooks')

describe('Auth Hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('useRole', () => {
    it('returns admin role when user is admin', () => {
      mockUseAuthStore.mockImplementation((selector) =>
        selector({ getUserRole: () => 'admin' })
      )

      const { result } = renderHook(() => useRole())
      expect(result.current).toBe('admin')
    })

    it('returns agent role when user is agent', () => {
      mockUseAuthStore.mockImplementation((selector) =>
        selector({ getUserRole: () => 'agent' })
      )

      const { result } = renderHook(() => useRole())
      expect(result.current).toBe('agent')
    })

    it('returns null when not authenticated', () => {
      mockUseAuthStore.mockImplementation((selector) =>
        selector({ getUserRole: () => null })
      )

      const { result } = renderHook(() => useRole())
      expect(result.current).toBeNull()
    })
  })

  describe('usePermissions', () => {
    it('returns admin permissions', () => {
      const adminPermissions = [
        { resource: 'reservations', action: 'create' },
        { resource: 'reservations', action: 'read' },
        { resource: 'users', action: 'read' },
      ]

      mockUseAuthStore.mockImplementation((selector) =>
        selector({ permissions: adminPermissions })
      )

      const { result } = renderHook(() => usePermissions())
      expect(result.current).toEqual(adminPermissions)
    })

    it('returns empty array when not authenticated', () => {
      mockUseAuthStore.mockImplementation((selector) =>
        selector({ permissions: [] })
      )

      const { result } = renderHook(() => usePermissions())
      expect(result.current).toEqual([])
    })
  })

  describe('useHasPermission', () => {
    it('returns function that checks permissions correctly', () => {
      const mockHasPermission = vi.fn()
        .mockImplementation((resource, action) =>
          resource === 'reservations' && action === 'create'
        )

      mockUseAuthStore.mockImplementation((selector) =>
        selector({ hasPermission: mockHasPermission })
      )

      const { result } = renderHook(() => useHasPermission())

      expect(result.current('reservations', 'create')).toBe(true)
      expect(result.current('users', 'delete')).toBe(false)
      expect(mockHasPermission).toHaveBeenCalledWith('reservations', 'create')
      expect(mockHasPermission).toHaveBeenCalledWith('users', 'delete')
    })
  })

  describe('useIsAdmin', () => {
    it('returns true when user is admin', () => {
      mockUseAuthStore.mockImplementation((selector) =>
        selector({ getUserRole: () => 'admin' })
      )

      const { result } = renderHook(() => useIsAdmin())
      expect(result.current).toBe(true)
    })

    it('returns false when user is agent', () => {
      mockUseAuthStore.mockImplementation((selector) =>
        selector({ getUserRole: () => 'agent' })
      )

      const { result } = renderHook(() => useIsAdmin())
      expect(result.current).toBe(false)
    })

    it('returns false when not authenticated', () => {
      mockUseAuthStore.mockImplementation((selector) =>
        selector({ getUserRole: () => null })
      )

      const { result } = renderHook(() => useIsAdmin())
      expect(result.current).toBe(false)
    })
  })

  describe('useIsAgent', () => {
    it('returns true when user is agent', () => {
      mockUseAuthStore.mockImplementation((selector) =>
        selector({ getUserRole: () => 'agent' })
      )

      const { result } = renderHook(() => useIsAgent())
      expect(result.current).toBe(true)
    })

    it('returns false when user is admin', () => {
      mockUseAuthStore.mockImplementation((selector) =>
        selector({ getUserRole: () => 'admin' })
      )

      const { result } = renderHook(() => useIsAgent())
      expect(result.current).toBe(false)
    })

    it('returns false when not authenticated', () => {
      mockUseAuthStore.mockImplementation((selector) =>
        selector({ getUserRole: () => null })
      )

      const { result } = renderHook(() => useIsAgent())
      expect(result.current).toBe(false)
    })
  })

  describe('useUserProfile', () => {
    it('returns user profile when authenticated', () => {
      mockUseAuthStore.mockImplementation((selector) =>
        selector({ userProfile: mockUserProfile })
      )

      const { result } = renderHook(() => useUserProfile())
      expect(result.current).toEqual(mockUserProfile)
    })

    it('returns null when not authenticated', () => {
      mockUseAuthStore.mockImplementation((selector) =>
        selector({ userProfile: null })
      )

      const { result } = renderHook(() => useUserProfile())
      expect(result.current).toBeNull()
    })
  })

  describe('useAuth', () => {
    it('returns complete auth state when authenticated', () => {
      const mockStore = {
        user: mockAuthStoreAuthenticated.user,
        userProfile: mockAuthStoreAuthenticated.userProfile,
        session: mockAuthStoreAuthenticated.session,
        loading: false,
        signIn: vi.fn(),
        signOut: vi.fn(),
        initialize: vi.fn(),
      }

      mockUseAuthStore.mockImplementation((selector) => selector(mockStore))

      const { result } = renderHook(() => useAuth())

      expect(result.current.user).toEqual(mockStore.user)
      expect(result.current.userProfile).toEqual(mockStore.userProfile)
      expect(result.current.session).toEqual(mockStore.session)
      expect(result.current.loading).toBe(false)
      expect(result.current.isAuthenticated).toBe(true)
      expect(result.current.signIn).toBe(mockStore.signIn)
      expect(result.current.signOut).toBe(mockStore.signOut)
      expect(result.current.initialize).toBe(mockStore.initialize)
    })

    it('returns unauthenticated state when not signed in', () => {
      const mockStore = {
        user: null,
        userProfile: null,
        session: null,
        loading: false,
        signIn: vi.fn(),
        signOut: vi.fn(),
        initialize: vi.fn(),
      }

      mockUseAuthStore.mockImplementation((selector) => selector(mockStore))

      const { result } = renderHook(() => useAuth())

      expect(result.current.user).toBeNull()
      expect(result.current.userProfile).toBeNull()
      expect(result.current.session).toBeNull()
      expect(result.current.loading).toBe(false)
      expect(result.current.isAuthenticated).toBe(false)
    })

    it('returns loading state during initialization', () => {
      const mockStore = {
        user: null,
        userProfile: null,
        session: null,
        loading: true,
        signIn: vi.fn(),
        signOut: vi.fn(),
        initialize: vi.fn(),
      }

      mockUseAuthStore.mockImplementation((selector) => selector(mockStore))

      const { result } = renderHook(() => useAuth())

      expect(result.current.loading).toBe(true)
      expect(result.current.isAuthenticated).toBe(false)
    })
  })

  describe('usePermissionCheck', () => {
    it('returns permission utilities for admin user', () => {
      const mockHasPermission = vi.fn()
        .mockImplementation((resource, action) => {
          const adminPermissions = [
            'reservations:create', 'reservations:read', 'reservations:update', 'reservations:delete',
            'customers:create', 'customers:read', 'customers:update', 'customers:delete',
            'users:read', 'reports:read', 'settings:update'
          ]
          return adminPermissions.includes(`${resource}:${action}`)
        })

      mockUseAuthStore.mockImplementation((selector) => {
        if (selector === mockUseAuthStore.mock.calls[0]?.[0]) {
          return mockHasPermission
        }
        return selector({ getUserRole: () => 'admin' })
      })

      const { result } = renderHook(() => usePermissionCheck())

      expect(result.current.canCreateReservations()).toBe(true)
      expect(result.current.canReadReservations()).toBe(true)
      expect(result.current.canUpdateReservations()).toBe(true)
      expect(result.current.canDeleteReservations()).toBe(true)
      expect(result.current.canCreateCustomers()).toBe(true)
      expect(result.current.canReadCustomers()).toBe(true)
      expect(result.current.canUpdateCustomers()).toBe(true)
      expect(result.current.canDeleteCustomers()).toBe(true)
      expect(result.current.canManageUsers()).toBe(true)
      expect(result.current.canReadReports()).toBe(true)
      expect(result.current.canManageSettings()).toBe(true)
      expect(result.current.isAdmin()).toBe(true)
      expect(result.current.isAgent()).toBe(false)
    })

    it('returns limited permissions for agent user', () => {
      const mockHasPermission = vi.fn()
        .mockImplementation((resource, action) => {
          const agentPermissions = [
            'reservations:create', 'reservations:read', 'reservations:update',
            'customers:read', 'customers:update'
          ]
          return agentPermissions.includes(`${resource}:${action}`)
        })

      mockUseAuthStore.mockImplementation((selector) => {
        if (selector === mockUseAuthStore.mock.calls[0]?.[0]) {
          return mockHasPermission
        }
        return selector({ getUserRole: () => 'agent' })
      })

      const { result } = renderHook(() => usePermissionCheck())

      expect(result.current.canCreateReservations()).toBe(true)
      expect(result.current.canReadReservations()).toBe(true)
      expect(result.current.canUpdateReservations()).toBe(true)
      expect(result.current.canDeleteReservations()).toBe(false)
      expect(result.current.canCreateCustomers()).toBe(false)
      expect(result.current.canReadCustomers()).toBe(true)
      expect(result.current.canUpdateCustomers()).toBe(true)
      expect(result.current.canDeleteCustomers()).toBe(false)
      expect(result.current.canManageUsers()).toBe(false)
      expect(result.current.canReadReports()).toBe(false)
      expect(result.current.canManageSettings()).toBe(false)
      expect(result.current.isAdmin()).toBe(false)
      expect(result.current.isAgent()).toBe(true)
    })

    it('returns generic hasPermission function', () => {
      const mockHasPermission = vi.fn().mockReturnValue(true)

      mockUseAuthStore.mockImplementation((selector) => {
        if (selector === mockUseAuthStore.mock.calls[0]?.[0]) {
          return mockHasPermission
        }
        return selector({ getUserRole: () => 'admin' })
      })

      const { result } = renderHook(() => usePermissionCheck())

      expect(result.current.hasPermission('custom:resource', 'custom:action')).toBe(true)
      expect(mockHasPermission).toHaveBeenCalledWith('custom:resource', 'custom:action')
    })
  })
})