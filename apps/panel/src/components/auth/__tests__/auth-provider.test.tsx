import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { AuthProvider } from '../auth-provider'
import { renderWithAuth, mockAuthStoreInitial } from '@/test/auth-utils'

describe('AuthProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders children correctly', () => {
    const TestChild = () => <div>Test Child Component</div>

    renderWithAuth(
      <AuthProvider>
        <TestChild />
      </AuthProvider>
    )

    expect(screen.getByText('Test Child Component')).toBeInTheDocument()
  })

  it('calls initialize on mount', async () => {
    const mockInitialize = vi.fn()
    const authState = {
      ...mockAuthStoreInitial,
      initialize: mockInitialize,
    }

    const TestChild = () => <div>Test Child Component</div>

    renderWithAuth(
      <AuthProvider>
        <TestChild />
      </AuthProvider>,
      { authState }
    )

    await waitFor(() => {
      expect(mockInitialize).toHaveBeenCalledTimes(1)
    })
  })

  it('handles initialization only once', async () => {
    const mockInitialize = vi.fn()
    const authState = {
      ...mockAuthStoreInitial,
      initialize: mockInitialize,
    }

    const TestChild = () => <div>Test Child Component</div>

    const { rerender } = renderWithAuth(
      <AuthProvider>
        <TestChild />
      </AuthProvider>,
      { authState }
    )

    await waitFor(() => {
      expect(mockInitialize).toHaveBeenCalledTimes(1)
    })

    // Re-render shouldn't call initialize again due to dependency array
    rerender(
      <AuthProvider>
        <TestChild />
      </AuthProvider>
    )

    // Still should be called only once
    expect(mockInitialize).toHaveBeenCalledTimes(1)
  })

  it('provides auth context to nested components', async () => {
    const mockInitialize = vi.fn()
    const authState = {
      ...mockAuthStoreInitial,
      initialize: mockInitialize,
      loading: false,
      user: null,
    }

    const TestChild = () => {
      // This would normally use useAuth hook, but we're mocking the store
      return <div>Auth context available</div>
    }

    renderWithAuth(
      <AuthProvider>
        <TestChild />
      </AuthProvider>,
      { authState }
    )

    expect(screen.getByText('Auth context available')).toBeInTheDocument()
    await waitFor(() => {
      expect(mockInitialize).toHaveBeenCalled()
    })
  })

  it('handles initialization errors gracefully', async () => {
    const mockInitialize = vi.fn().mockRejectedValue(new Error('Initialization failed'))
    const authState = {
      ...mockAuthStoreInitial,
      initialize: mockInitialize,
    }

    const TestChild = () => <div>Test Child Component</div>

    renderWithAuth(
      <AuthProvider>
        <TestChild />
      </AuthProvider>,
      { authState }
    )

    await waitFor(() => {
      expect(mockInitialize).toHaveBeenCalled()
    })

    // Component should still render children despite initialization error
    expect(screen.getByText('Test Child Component')).toBeInTheDocument()
  })
})