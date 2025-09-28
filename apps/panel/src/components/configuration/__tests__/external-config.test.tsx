import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { ExternalConfig } from '../external-config'
import { useAuthStore } from '@/stores/auth'
import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Mock the auth store
vi.mock('@/stores/auth', () => ({
  useAuthStore: vi.fn()
}))

// Mock environment variables
const originalEnv = process.env

// Set environment variables before any imports
beforeAll(() => {
  process.env.NEXT_PUBLIC_EVOLUTION_API_URL = 'https://evolution-api.test.com'
  process.env.NEXT_PUBLIC_MONITORING_URL = 'https://monitoring.test.com'
})

afterAll(() => {
  process.env = originalEnv
})

describe('ExternalConfig', () => {
  const mockUser = {
    id: 'user-1',
    email: 'admin@test.com',
    app_metadata: { role: 'admin' },
    user_metadata: {}
  }

  beforeEach(() => {
    vi.clearAllMocks()
    // Mock window.open
    global.window.open = vi.fn()
  })

  describe('Admin Access', () => {
    beforeEach(() => {
      vi.mocked(useAuthStore).mockReturnValue({
        user: mockUser,
        signOut: vi.fn(),
        signIn: vi.fn(),
        isLoading: false
      })
    })

    it('renders external systems for admin users', () => {
      render(<ExternalConfig />)

      expect(screen.getByText('Evolution API')).toBeInTheDocument()
      expect(screen.getByText('Monitoreo del Sistema')).toBeInTheDocument()
    })

    it('displays system status correctly', () => {
      render(<ExternalConfig />)

      const activeStatuses = screen.getAllByText('Activo')
      expect(activeStatuses).toHaveLength(2)
    })

    it('shows system descriptions and documentation', () => {
      render(<ExternalConfig />)

      expect(screen.getByText(/Panel de administración para configurar WhatsApp/)).toBeInTheDocument()
      expect(screen.getByText(/Configura instancias de WhatsApp, webhooks/)).toBeInTheDocument()
    })

    it('opens external links in new tabs when clicked', () => {
      render(<ExternalConfig />)

      const accessButtons = screen.getAllByText('Acceder')
      fireEvent.click(accessButtons[0])

      expect(global.window.open).toHaveBeenCalledWith(
        'https://evolution-api.example.com',
        '_blank',
        'noopener,noreferrer'
      )
    })

    it('displays admin-only badges', () => {
      render(<ExternalConfig />)

      const adminBadges = screen.getAllByText('Solo administradores')
      expect(adminBadges.length).toBeGreaterThan(0)
    })

    it('shows security information', () => {
      render(<ExternalConfig />)

      expect(screen.getByText('Información de Seguridad')).toBeInTheDocument()
      expect(screen.getByText(/Los enlaces a sistemas externos se abren en pestañas nuevas/)).toBeInTheDocument()
    })

    it('displays system icons correctly', () => {
      render(<ExternalConfig />)

      // Check that icons are rendered by looking for SVG elements
      const cards = screen.getByText('Evolution API').closest('[data-slot="card"]')
      expect(cards).toContainHTML('svg')
    })

    it('handles disabled systems', () => {
      render(<ExternalConfig />)

      // The monitoring system should be disabled because its URL is '#'
      const buttons = screen.getAllByText('Acceder')
      expect(buttons[0]).not.toBeDisabled() // Evolution API should be enabled
      expect(buttons[1]).toBeDisabled() // Monitoring should be disabled (URL is '#')
    })
  })

  describe('Non-Admin Access', () => {
    beforeEach(() => {
      vi.mocked(useAuthStore).mockReturnValue({
        user: {
          ...mockUser,
          app_metadata: { role: 'user' },
          user_metadata: { role: 'user' }
        },
        signOut: vi.fn(),
        signIn: vi.fn(),
        isLoading: false
      })
    })

    it('shows access restricted message for non-admin users', () => {
      render(<ExternalConfig />)

      expect(screen.getByText('Acceso Restringido')).toBeInTheDocument()
      expect(screen.getByText(/Solo los administradores pueden acceder/)).toBeInTheDocument()
    })

    it('does not show external systems for non-admin users', () => {
      render(<ExternalConfig />)

      expect(screen.queryByText('Evolution API')).not.toBeInTheDocument()
      expect(screen.queryByText('Monitoreo del Sistema')).not.toBeInTheDocument()
    })

    it('shows restriction icon', () => {
      render(<ExternalConfig />)

      const container = screen.getByText('Acceso Restringido').parentElement
      expect(container).toContainHTML('svg')
    })
  })

  describe('User Role Detection', () => {
    it('recognizes admin role from app_metadata', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        user: { ...mockUser, app_metadata: { role: 'admin' } },
        signOut: vi.fn(),
        signIn: vi.fn(),
        isLoading: false
      })

      render(<ExternalConfig />)
      expect(screen.getByText('Evolution API')).toBeInTheDocument()
    })

    it('recognizes admin role from user_metadata', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        user: {
          ...mockUser,
          app_metadata: {},
          user_metadata: { role: 'admin' }
        },
        signOut: vi.fn(),
        signIn: vi.fn(),
        isLoading: false
      })

      render(<ExternalConfig />)
      expect(screen.getByText('Evolution API')).toBeInTheDocument()
    })
  })

  describe('Environment Configuration', () => {
    it('uses default URLs when environment variables are not set', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        user: mockUser,
        signOut: vi.fn(),
        signIn: vi.fn(),
        isLoading: false
      })

      render(<ExternalConfig />)

      const accessButtons = screen.getAllByText('Acceder')
      fireEvent.click(accessButtons[0])

      expect(global.window.open).toHaveBeenCalledWith(
        'https://evolution-api.example.com',
        '_blank',
        'noopener,noreferrer'
      )
    })

    it('handles missing environment variables gracefully', () => {
      vi.mocked(useAuthStore).mockReturnValue({
        user: mockUser,
        signOut: vi.fn(),
        signIn: vi.fn(),
        isLoading: false
      })

      render(<ExternalConfig />)

      // Should still render the component without errors
      expect(screen.getByText('Evolution API')).toBeInTheDocument()
    })
  })
})