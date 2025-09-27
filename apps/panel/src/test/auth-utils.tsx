import { ReactElement } from 'react'
import { render, RenderOptions } from '@testing-library/react'
import { vi } from 'vitest'
import type { User, Session } from '@supabase/supabase-js'
import type { UserProfile, UserRole } from '@reservas/shared-types'

// Mock user data
export const mockUser: User = {
  id: 'test-user-id',
  email: 'test@example.com',
  created_at: '2023-01-01T00:00:00Z',
  updated_at: '2023-01-01T00:00:00Z',
  last_sign_in_at: '2023-01-01T00:00:00Z',
  user_metadata: {
    role: 'admin',
    first_name: 'Test',
    last_name: 'User',
  },
  app_metadata: {},
  aud: 'authenticated',
  confirmation_sent_at: undefined,
  confirmed_at: '2023-01-01T00:00:00Z',
  email_confirmed_at: '2023-01-01T00:00:00Z',
  phone: undefined,
  phone_confirmed_at: undefined,
  recovery_sent_at: undefined,
  role: undefined,
}

export const mockAgentUser: User = {
  ...mockUser,
  id: 'test-agent-id',
  email: 'agent@example.com',
  user_metadata: {
    role: 'agent',
    first_name: 'Test',
    last_name: 'Agent',
  },
}

export const mockSession: Session = {
  access_token: 'mock-access-token',
  refresh_token: 'mock-refresh-token',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  token_type: 'bearer',
  user: mockUser,
}

export const mockUserProfile: UserProfile = {
  id: mockUser.id,
  email: mockUser.email!,
  role: 'admin' as UserRole,
  firstName: 'Test',
  lastName: 'User',
  createdAt: mockUser.created_at,
  updatedAt: mockUser.updated_at!,
  lastLoginAt: mockUser.last_sign_in_at!,
}

export const mockAgentProfile: UserProfile = {
  ...mockUserProfile,
  id: mockAgentUser.id,
  email: mockAgentUser.email!,
  role: 'agent' as UserRole,
  firstName: 'Test',
  lastName: 'Agent',
}

// Mock auth store states
export const mockAuthStoreInitial = {
  user: null,
  userProfile: null,
  session: null,
  loading: true,
  permissions: [],
  signIn: vi.fn(),
  signOut: vi.fn(),
  initialize: vi.fn(),
  hasPermission: vi.fn(),
  getUserRole: vi.fn(() => null),
}

export const mockAuthStoreAuthenticated = {
  ...mockAuthStoreInitial,
  user: mockUser,
  userProfile: mockUserProfile,
  session: mockSession,
  loading: false,
  permissions: [
    { resource: 'reservations', action: 'create' },
    { resource: 'reservations', action: 'read' },
    { resource: 'reservations', action: 'update' },
    { resource: 'reservations', action: 'delete' },
    { resource: 'customers', action: 'create' },
    { resource: 'customers', action: 'read' },
    { resource: 'customers', action: 'update' },
    { resource: 'customers', action: 'delete' },
    { resource: 'users', action: 'read' },
    { resource: 'reports', action: 'read' },
    { resource: 'settings', action: 'update' },
  ],
  hasPermission: vi.fn((resource: string, action: string) => true),
  getUserRole: vi.fn(() => 'admin' as UserRole),
}

export const mockAuthStoreAgent = {
  ...mockAuthStoreAuthenticated,
  user: mockAgentUser,
  userProfile: mockAgentProfile,
  permissions: [
    { resource: 'reservations', action: 'create' },
    { resource: 'reservations', action: 'read' },
    { resource: 'reservations', action: 'update' },
    { resource: 'customers', action: 'read' },
    { resource: 'customers', action: 'update' },
  ],
  hasPermission: vi.fn((resource: string, action: string) => {
    const agentPermissions = [
      'reservations:create', 'reservations:read', 'reservations:update',
      'customers:read', 'customers:update'
    ]
    return agentPermissions.includes(`${resource}:${action}`)
  }),
  getUserRole: vi.fn(() => 'agent' as UserRole),
}

// Custom render function with auth context
interface ExtendedRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  authState?: typeof mockAuthStoreInitial
}

export function renderWithAuth(
  ui: ReactElement,
  { authState = mockAuthStoreInitial, ...renderOptions }: ExtendedRenderOptions = {}
) {
  // Mock the auth store with provided state
  vi.mock('@/stores/auth', () => ({
    useAuthStore: vi.fn((selector: any) => {
      if (typeof selector === 'function') {
        return selector(authState)
      }
      return authState
    }),
  }))

  return render(ui, renderOptions)
}

// Helper to create mock auth errors
export const createMockAuthError = (message: string) => ({
  message,
  status: 400,
  name: 'AuthError',
})

// Helper to wait for auth state changes
export const waitForAuthState = (timeout = 1000) =>
  new Promise(resolve => setTimeout(resolve, timeout))