import React from 'react'
import { render, screen, waitFor, act } from '@testing-library/react'
import { ChatwootAuthProvider, useChatwootAuth, ChatwootAuthGuard } from '../chatwoot-auth'
import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Mock the configuration module
const mockConfig = {
  baseUrl: 'https://test-chatwoot.example.com',
  accountId: 'test-account',
  accessToken: 'test-token',
  authMethod: 'basic' as const,
  timeout: 30000
}

vi.mock('@/lib/config/chatwoot', () => ({
  getChatwootConfig: vi.fn(() => mockConfig)
}))

// Mock fetch
global.fetch = vi.fn()

describe('ChatwootAuthProvider', () => {
  const TestComponent = () => {
    const auth = useChatwootAuth()
    return (
      <div>
        <div data-testid="auth-status">
          {auth.isAuthenticated ? 'authenticated' : 'not-authenticated'}
        </div>
        <div data-testid="loading-status">
          {auth.isLoading ? 'loading' : 'loaded'}
        </div>
        <div data-testid="error-status">
          {auth.error || 'no-error'}
        </div>
        <div data-testid="auth-method">{auth.authMethod}</div>
        <button onClick={auth.authenticate} data-testid="auth-button">
          Authenticate
        </button>
        <button onClick={auth.logout} data-testid="logout-button">
          Logout
        </button>
      </div>
    )
  }

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    sessionStorage.clear()
    ;(fetch as any).mockClear()
  })

  it('initializes with loading state', () => {
    ;(fetch as any).mockImplementation(() => new Promise(() => {})) // Never resolves

    render(
      <ChatwootAuthProvider>
        <TestComponent />
      </ChatwootAuthProvider>
    )

    expect(screen.getByTestId('auth-status')).toHaveTextContent('not-authenticated')
    expect(screen.getByTestId('loading-status')).toHaveTextContent('loading')
    expect(screen.getByTestId('auth-method')).toHaveTextContent('basic')
  })

  it('authenticates successfully with valid credentials', async () => {
    ;(fetch as any).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ id: 'test-account' })
    })

    render(
      <ChatwootAuthProvider>
        <TestComponent />
      </ChatwootAuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated')
      expect(screen.getByTestId('loading-status')).toHaveTextContent('loaded')
      expect(screen.getByTestId('error-status')).toHaveTextContent('no-error')
    })

    expect(fetch).toHaveBeenCalledWith(
      'https://test-chatwoot.example.com/api/v1/accounts/test-account',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          'Authorization': 'Bearer test-token'
        })
      })
    )
  })

  it('handles authentication failure', async () => {
    ;(fetch as any).mockResolvedValueOnce({
      ok: false,
      status: 401,
      statusText: 'Unauthorized'
    })

    render(
      <ChatwootAuthProvider>
        <TestComponent />
      </ChatwootAuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('not-authenticated')
      expect(screen.getByTestId('loading-status')).toHaveTextContent('loaded')
      expect(screen.getByTestId('error-status')).toHaveTextContent('Error de autenticación: 401 Unauthorized')
    })
  })

  it('handles network errors', async () => {
    ;(fetch as any).mockRejectedValueOnce(new Error('Network error'))

    render(
      <ChatwootAuthProvider>
        <TestComponent />
      </ChatwootAuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('not-authenticated')
      expect(screen.getByTestId('error-status')).toHaveTextContent('Network error')
    })
  })

  it('handles missing access token', async () => {
    const configWithoutToken = { ...mockConfig, accessToken: undefined }
    const { getChatwootConfig } = require('@/lib/config/chatwoot')
    ;(getChatwootConfig as any).mockReturnValueOnce(configWithoutToken)

    render(
      <ChatwootAuthProvider>
        <TestComponent />
      </ChatwootAuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('error-status')).toHaveTextContent(
        'Token de acceso requerido para autenticación básica'
      )
    })
  })

  it('clears authentication state on logout', async () => {
    ;(fetch as any).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ id: 'test-account' })
    })

    render(
      <ChatwootAuthProvider>
        <TestComponent />
      </ChatwootAuthProvider>
    )

    // Wait for initial authentication
    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated')
    })

    // Logout
    act(() => {
      screen.getByTestId('logout-button').click()
    })

    expect(screen.getByTestId('auth-status')).toHaveTextContent('not-authenticated')
    expect(screen.getByTestId('error-status')).toHaveTextContent('no-error')
  })

  it('stores session data on successful authentication', async () => {
    ;(fetch as any).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ id: 'test-account' })
    })

    render(
      <ChatwootAuthProvider>
        <TestComponent />
      </ChatwootAuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('auth-status')).toHaveTextContent('authenticated')
    })

    const sessionData = sessionStorage.getItem('chatwoot_session')
    expect(sessionData).toBeTruthy()

    const parsedData = JSON.parse(sessionData!)
    expect(parsedData.authenticated).toBe(true)
    expect(parsedData.method).toBe('basic')
  })

  it('handles configuration errors gracefully', () => {
    const { getChatwootConfig } = require('@/lib/config/chatwoot')
    ;(getChatwootConfig as any).mockImplementation(() => {
      throw new Error('Configuration error')
    })

    render(
      <ChatwootAuthProvider>
        <TestComponent />
      </ChatwootAuthProvider>
    )

    expect(screen.getByTestId('error-status')).toHaveTextContent('Configuración de Chatwoot no disponible')
  })
})

describe('ChatwootAuthGuard', () => {
  const AuthenticatedContent = () => <div data-testid="authenticated-content">Secret Content</div>
  const FallbackContent = () => <div data-testid="fallback-content">Please authenticate</div>

  it('shows content when authenticated', async () => {
    ;(fetch as any).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ id: 'test-account' })
    })

    render(
      <ChatwootAuthProvider>
        <ChatwootAuthGuard fallback={<FallbackContent />}>
          <AuthenticatedContent />
        </ChatwootAuthGuard>
      </ChatwootAuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('authenticated-content')).toBeInTheDocument()
      expect(screen.queryByTestId('fallback-content')).not.toBeInTheDocument()
    })
  })

  it('shows fallback when not authenticated', async () => {
    ;(fetch as any).mockResolvedValueOnce({
      ok: false,
      status: 401,
      statusText: 'Unauthorized'
    })

    render(
      <ChatwootAuthProvider>
        <ChatwootAuthGuard fallback={<FallbackContent />}>
          <AuthenticatedContent />
        </ChatwootAuthGuard>
      </ChatwootAuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('fallback-content')).toBeInTheDocument()
      expect(screen.queryByTestId('authenticated-content')).not.toBeInTheDocument()
    })
  })

  it('shows loading state while authenticating', () => {
    ;(fetch as any).mockImplementation(() => new Promise(() => {})) // Never resolves

    render(
      <ChatwootAuthProvider>
        <ChatwootAuthGuard fallback={<FallbackContent />}>
          <AuthenticatedContent />
        </ChatwootAuthGuard>
      </ChatwootAuthProvider>
    )

    expect(screen.getByText('Verificando autenticación...')).toBeInTheDocument()
    expect(screen.queryByTestId('authenticated-content')).not.toBeInTheDocument()
    expect(screen.queryByTestId('fallback-content')).not.toBeInTheDocument()
  })

  it('shows content when requireAuth is false', async () => {
    ;(fetch as any).mockResolvedValueOnce({
      ok: false,
      status: 401,
      statusText: 'Unauthorized'
    })

    render(
      <ChatwootAuthProvider>
        <ChatwootAuthGuard requireAuth={false} fallback={<FallbackContent />}>
          <AuthenticatedContent />
        </ChatwootAuthGuard>
      </ChatwootAuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('authenticated-content')).toBeInTheDocument()
    })
  })
})