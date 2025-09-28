import React from 'react'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import ConversationsPage from '../page'
import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Mock the next/navigation module
vi.mock('next/navigation', () => ({
  usePathname: () => '/conversations',
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn()
  })
}))

// Mock the configuration module
const mockConfig = {
  baseUrl: 'https://test-chatwoot.example.com',
  accountId: 'test-account',
  accessToken: 'test-token',
  authMethod: 'basic' as const,
  timeout: 30000,
  enablePostMessage: true,
  allowedOrigins: ['https://test-chatwoot.example.com']
}

vi.mock('@/lib/config/chatwoot', () => ({
  getChatwootConfig: vi.fn(() => mockConfig),
  buildChatwootUrl: vi.fn(() => 'https://test-chatwoot.example.com/app/accounts/test-account'),
  validateChatwootConfig: vi.fn(() => ({ isValid: true, errors: [] }))
}))

// Mock fetch
global.fetch = vi.fn()

// Mock ResizeObserver
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn()
}))

describe('ConversationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(fetch as any).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 'test-account' })
    })
  })

  it('renders page with breadcrumb navigation', async () => {
    render(<ConversationsPage />)

    await waitFor(() => {
      expect(screen.getByText('Dashboard')).toBeInTheDocument()
      expect(screen.getByText('Conversaciones')).toBeInTheDocument()
    })
  })

  it('displays page title and description', async () => {
    render(<ConversationsPage />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /conversaciones/i })).toBeInTheDocument()
      expect(screen.getByText(/gestiona las conversaciones de clientes/i)).toBeInTheDocument()
    })
  })

  it('renders external link button', async () => {
    render(<ConversationsPage />)

    await waitFor(() => {
      const externalLinkButton = screen.getByRole('button', { name: /abrir en nueva pestaña/i })
      expect(externalLinkButton).toBeInTheDocument()
    })
  })

  it('opens Chatwoot in new tab when external link is clicked', async () => {
    const windowOpenSpy = vi.spyOn(window, 'open').mockImplementation(() => null)

    render(<ConversationsPage />)

    await waitFor(() => {
      const externalLinkButton = screen.getByRole('button', { name: /abrir en nueva pestaña/i })
      fireEvent.click(externalLinkButton)
    })

    expect(windowOpenSpy).toHaveBeenCalledWith(
      'https://test-chatwoot.example.com/app/accounts/test-account',
      '_blank'
    )

    windowOpenSpy.mockRestore()
  })

  it('renders Chatwoot iframe when authenticated', async () => {
    render(<ConversationsPage />)

    await waitFor(() => {
      const iframe = screen.getByTitle('Chatwoot Conversations')
      expect(iframe).toBeInTheDocument()
      expect(iframe).toHaveAttribute('src', 'https://test-chatwoot.example.com/app/accounts/test-account')
    })
  })

  it('handles authentication errors gracefully', async () => {
    ;(fetch as any).mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized'
    })

    render(<ConversationsPage />)

    await waitFor(() => {
      expect(screen.getByText(/error de configuración/i)).toBeInTheDocument()
      expect(screen.getByText(/401 unauthorized/i)).toBeInTheDocument()
    })
  })

  it('handles configuration errors', async () => {
    const { getChatwootConfig } = require('@/lib/config/chatwoot')
    ;(getChatwootConfig as any).mockImplementation(() => {
      throw new Error('Missing configuration')
    })

    render(<ConversationsPage />)

    await waitFor(() => {
      expect(screen.getByText(/error de configuración/i)).toBeInTheDocument()
      expect(screen.getByText(/missing configuration/i)).toBeInTheDocument()
    })
  })

  it('provides retry functionality on error', async () => {
    ;(fetch as any).mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Server Error'
    })

    render(<ConversationsPage />)

    await waitFor(() => {
      const retryButton = screen.getByRole('button', { name: /reintentar/i })
      expect(retryButton).toBeInTheDocument()
    })

    // Mock successful retry
    ;(fetch as any).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ id: 'test-account' })
    })

    const retryButton = screen.getByRole('button', { name: /reintentar/i })
    fireEvent.click(retryButton)

    await waitFor(() => {
      expect(screen.getByTitle('Chatwoot Conversations')).toBeInTheDocument()
    })
  })

  it('displays loading state during configuration', () => {
    const { buildChatwootUrl } = require('@/lib/config/chatwoot')
    ;(buildChatwootUrl as any).mockImplementation(() => {
      // Return empty string to simulate loading
      return ''
    })

    render(<ConversationsPage />)

    expect(screen.getByText(/cargando configuración/i)).toBeInTheDocument()
  })

  it('provides link to settings on configuration error', async () => {
    const { getChatwootConfig } = require('@/lib/config/chatwoot')
    ;(getChatwootConfig as any).mockImplementation(() => {
      throw new Error('Configuration error')
    })

    render(<ConversationsPage />)

    await waitFor(() => {
      const settingsLink = screen.getByRole('link', { name: /configuración/i })
      expect(settingsLink).toBeInTheDocument()
      expect(settingsLink).toHaveAttribute('href', '/settings')
    })
  })

  it('handles iframe loading errors', async () => {
    render(<ConversationsPage />)

    await waitFor(() => {
      const iframe = screen.getByTitle('Chatwoot Conversations')
      fireEvent.error(iframe)
    })

    // Should still show the page structure but handle the iframe error
    expect(screen.getByRole('heading', { name: /conversaciones/i })).toBeInTheDocument()
  })

  it('validates configuration before rendering iframe', async () => {
    const { validateChatwootConfig } = require('@/lib/config/chatwoot')
    ;(validateChatwootConfig as any).mockReturnValue({
      isValid: false,
      errors: ['Invalid base URL', 'Missing account ID']
    })

    render(<ConversationsPage />)

    await waitFor(() => {
      expect(screen.getByText(/error de configuración/i)).toBeInTheDocument()
      expect(screen.getByText(/invalid base url, missing account id/i)).toBeInTheDocument()
    })
  })

  it('includes responsive design classes', async () => {
    render(<ConversationsPage />)

    await waitFor(() => {
      const container = screen.getByTitle('Chatwoot Conversations').closest('div')
      expect(container).toHaveClass('rounded-lg', 'border')
    })
  })

  it('sets proper iframe security attributes', async () => {
    render(<ConversationsPage />)

    await waitFor(() => {
      const iframe = screen.getByTitle('Chatwoot Conversations')
      expect(iframe).toHaveAttribute('sandbox', expect.stringContaining('allow-same-origin'))
      expect(iframe).toHaveAttribute('sandbox', expect.stringContaining('allow-scripts'))
    })
  })
})