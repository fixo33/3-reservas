import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { ProtectedRoute, withAuth, ConditionalRender } from '../protected-route'
import {
  renderWithAuth,
  mockAuthStoreInitial,
  mockAuthStoreAuthenticated,
  mockAuthStoreAgent,
} from '@/test/auth-utils'

// Mock next/navigation
const mockPush = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}))

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows loading state when auth is loading', () => {
    const authState = {
      ...mockAuthStoreInitial,
      loading: true,
    }

    renderWithAuth(
      <ProtectedRoute>
        <div>Protected Content</div>
      </ProtectedRoute>,
      { authState }
    )

    expect(screen.getByRole('status', { hidden: true })).toBeInTheDocument() // Loading spinner
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument()
  })

  it('redirects to login when not authenticated', async () => {
    const authState = {
      ...mockAuthStoreInitial,
      loading: false,
      user: null,
      session: null,
    }

    renderWithAuth(
      <ProtectedRoute>
        <div>Protected Content</div>
      </ProtectedRoute>,
      { authState }
    )

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/auth/login')
    })
  })

  it('redirects to custom login path when specified', async () => {
    const authState = {
      ...mockAuthStoreInitial,
      loading: false,
      user: null,
      session: null,
    }

    renderWithAuth(
      <ProtectedRoute redirectTo="/custom-login">
        <div>Protected Content</div>
      </ProtectedRoute>,
      { authState }
    )

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/custom-login')
    })
  })

  it('renders children when authenticated', () => {
    renderWithAuth(
      <ProtectedRoute>
        <div>Protected Content</div>
      </ProtectedRoute>,
      { authState: mockAuthStoreAuthenticated }
    )

    expect(screen.getByText('Protected Content')).toBeInTheDocument()
  })

  it('redirects when user lacks required role', async () => {
    renderWithAuth(
      <ProtectedRoute requiredRole="admin">
        <div>Admin Only Content</div>
      </ProtectedRoute>,
      { authState: mockAuthStoreAgent }
    )

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/unauthorized')
    })
  })

  it('renders content when user has required role', () => {
    renderWithAuth(
      <ProtectedRoute requiredRole="admin">
        <div>Admin Only Content</div>
      </ProtectedRoute>,
      { authState: mockAuthStoreAuthenticated }
    )

    expect(screen.getByText('Admin Only Content')).toBeInTheDocument()
  })

  it('redirects when user lacks required permission', async () => {
    const agentAuthState = {
      ...mockAuthStoreAgent,
      hasPermission: vi.fn(() => false),
    }

    renderWithAuth(
      <ProtectedRoute requiredPermission={{ resource: 'users', action: 'delete' }}>
        <div>Delete Users Content</div>
      </ProtectedRoute>,
      { authState: agentAuthState }
    )

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/unauthorized')
    })
  })

  it('renders content when user has required permission', () => {
    const adminAuthState = {
      ...mockAuthStoreAuthenticated,
      hasPermission: vi.fn(() => true),
    }

    renderWithAuth(
      <ProtectedRoute requiredPermission={{ resource: 'users', action: 'delete' }}>
        <div>Delete Users Content</div>
      </ProtectedRoute>,
      { authState: adminAuthState }
    )

    expect(screen.getByText('Delete Users Content')).toBeInTheDocument()
  })

  it('shows fallback content when not authenticated', () => {
    const authState = {
      ...mockAuthStoreInitial,
      loading: false,
      user: null,
      session: null,
    }

    renderWithAuth(
      <ProtectedRoute fallback={<div>Please log in</div>}>
        <div>Protected Content</div>
      </ProtectedRoute>,
      { authState }
    )

    expect(screen.getByText('Please log in')).toBeInTheDocument()
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument()
  })

  it('shows fallback content when lacking required role', () => {
    renderWithAuth(
      <ProtectedRoute requiredRole="admin" fallback={<div>Access Denied</div>}>
        <div>Admin Only Content</div>
      </ProtectedRoute>,
      { authState: mockAuthStoreAgent }
    )

    expect(screen.getByText('Access Denied')).toBeInTheDocument()
    expect(screen.queryByText('Admin Only Content')).not.toBeInTheDocument()
  })
})

describe('withAuth HOC', () => {
  it('wraps component with authentication protection', () => {
    const TestComponent = ({ message }: { message: string }) => <div>{message}</div>
    const ProtectedComponent = withAuth(TestComponent)

    renderWithAuth(
      <ProtectedComponent message="Protected Content" />,
      { authState: mockAuthStoreAuthenticated }
    )

    expect(screen.getByText('Protected Content')).toBeInTheDocument()
  })

  it('passes options to ProtectedRoute', async () => {
    const TestComponent = () => <div>Admin Content</div>
    const ProtectedComponent = withAuth(TestComponent, { requiredRole: 'admin' })

    renderWithAuth(<ProtectedComponent />, { authState: mockAuthStoreAgent })

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/unauthorized')
    })
  })
})

describe('ConditionalRender', () => {
  it('renders children when user has required role', () => {
    renderWithAuth(
      <ConditionalRender requiredRole="admin">
        <div>Admin Content</div>
      </ConditionalRender>,
      { authState: mockAuthStoreAuthenticated }
    )

    expect(screen.getByText('Admin Content')).toBeInTheDocument()
  })

  it('shows fallback when user lacks required role', () => {
    renderWithAuth(
      <ConditionalRender requiredRole="admin" fallback={<div>Not Admin</div>}>
        <div>Admin Content</div>
      </ConditionalRender>,
      { authState: mockAuthStoreAgent }
    )

    expect(screen.getByText('Not Admin')).toBeInTheDocument()
    expect(screen.queryByText('Admin Content')).not.toBeInTheDocument()
  })

  it('renders children when user has required permission', () => {
    const adminAuthState = {
      ...mockAuthStoreAuthenticated,
      hasPermission: vi.fn(() => true),
    }

    renderWithAuth(
      <ConditionalRender requiredPermission={{ resource: 'users', action: 'delete' }}>
        <div>Delete Users Button</div>
      </ConditionalRender>,
      { authState: adminAuthState }
    )

    expect(screen.getByText('Delete Users Button')).toBeInTheDocument()
  })

  it('shows fallback when user lacks required permission', () => {
    const agentAuthState = {
      ...mockAuthStoreAgent,
      hasPermission: vi.fn(() => false),
    }

    renderWithAuth(
      <ConditionalRender
        requiredPermission={{ resource: 'users', action: 'delete' }}
        fallback={<div>Permission Denied</div>}
      >
        <div>Delete Users Button</div>
      </ConditionalRender>,
      { authState: agentAuthState }
    )

    expect(screen.getByText('Permission Denied')).toBeInTheDocument()
    expect(screen.queryByText('Delete Users Button')).not.toBeInTheDocument()
  })

  it('renders children when no restrictions are specified', () => {
    renderWithAuth(
      <ConditionalRender>
        <div>Public Content</div>
      </ConditionalRender>,
      { authState: mockAuthStoreAuthenticated }
    )

    expect(screen.getByText('Public Content')).toBeInTheDocument()
  })
})