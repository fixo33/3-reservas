import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ActivitiesTable } from '../activities-table'
import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Mock the activities API
vi.mock('@/lib/api/activities', () => ({
  useActivitiesApi: vi.fn()
}))

// Mock Next.js Link
vi.mock('next/link', () => ({
  default: function MockLink({ children, href }: { children: React.ReactNode; href: string }) {
    return <a href={href}>{children}</a>
  }
}))

import { useActivitiesApi } from '@/lib/api/activities'

const mockActivitiesData = {
  data: [
    {
      id: '1',
      provider_id: '1',
      title: 'Tour de Snorkel en Arrecife',
      description: 'Experiencia submarina única en los arrecifes más hermosos',
      base_price_cents: 7500000,
      currency: 'cop',
      capacity: 8,
      status: 'active' as const,
      created_at: '2025-01-15T10:00:00Z',
      updated_at: '2025-01-15T10:00:00Z',
      provider: {
        id: '1',
        name: 'Aventuras Marinas',
        contact_email: 'info@aventurasmarinas.com',
        created_at: '2025-01-01T00:00:00Z',
        updated_at: '2025-01-01T00:00:00Z'
      }
    },
    {
      id: '2',
      provider_id: '2',
      title: 'Escalada en Roca Natural',
      description: 'Desafía tus límites en las mejores formaciones rocosas',
      base_price_cents: 5000000,
      currency: 'cop',
      capacity: 6,
      status: 'inactive' as const,
      created_at: '2025-01-14T15:30:00Z',
      updated_at: '2025-01-14T15:30:00Z',
      provider: {
        id: '2',
        name: 'Montaña Extrema',
        contact_email: 'contacto@montanaextrema.com',
        created_at: '2025-01-01T00:00:00Z',
        updated_at: '2025-01-01T00:00:00Z'
      }
    }
  ],
  total: 2,
  page: 1,
  limit: 10,
  totalPages: 1
}

const createQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
    },
  },
})

const renderWithQueryClient = (ui: React.ReactElement) => {
  const queryClient = createQueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
    </QueryClientProvider>
  )
}

describe('ActivitiesTable', () => {
  const mockToggleActivityStatus = vi.fn()
  const mockDeleteActivity = vi.fn()
  const mockDuplicateActivity = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useActivitiesApi).mockReturnValue({
      data: mockActivitiesData,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      toggleActivityStatus: mockToggleActivityStatus,
      deleteActivity: mockDeleteActivity,
      duplicateActivity: mockDuplicateActivity
    })
  })

  it('renders activities table with data', () => {
    renderWithQueryClient(<ActivitiesTable />)

    expect(screen.getByText('Tour de Snorkel en Arrecife')).toBeInTheDocument()
    expect(screen.getByText('Escalada en Roca Natural')).toBeInTheDocument()
    expect(screen.getByText('Aventuras Marinas')).toBeInTheDocument()
    expect(screen.getByText('Montaña Extrema')).toBeInTheDocument()
  })

  it('displays activity details correctly', () => {
    renderWithQueryClient(<ActivitiesTable />)

    // Check for price values (may be formatted differently)
    expect(screen.getByText(/75[.,]000/)).toBeInTheDocument()
    expect(screen.getByText(/50[.,]000/)).toBeInTheDocument()
    expect(screen.getByText('8 personas')).toBeInTheDocument()
    expect(screen.getByText('6 personas')).toBeInTheDocument()
  })

  it('shows status badges correctly', () => {
    renderWithQueryClient(<ActivitiesTable />)

    expect(screen.getByText('Activo')).toBeInTheDocument()
    expect(screen.getByText('Inactivo')).toBeInTheDocument()
  })

  it('allows searching activities', async () => {
    renderWithQueryClient(<ActivitiesTable />)

    const searchInput = screen.getByPlaceholderText('Buscar actividades...')
    fireEvent.change(searchInput, { target: { value: 'Snorkel' } })

    expect(searchInput).toHaveValue('Snorkel')
  })

  it('has filter controls', () => {
    renderWithQueryClient(<ActivitiesTable />)

    expect(screen.getByText('Todos los proveedores')).toBeInTheDocument()
    expect(screen.getByText('Todos')).toBeInTheDocument()
  })

  it('allows sorting by clicking column headers', () => {
    renderWithQueryClient(<ActivitiesTable />)

    const titleHeader = screen.getByText('Título')
    fireEvent.click(titleHeader)

    // Should show sort icon after clicking
    expect(titleHeader.closest('th')).toContainHTML('svg')
  })

  it('shows action menu for each activity', async () => {
    renderWithQueryClient(<ActivitiesTable />)

    const actionButtons = screen.getAllByLabelText(/abrir menú/i)
    expect(actionButtons.length).toBeGreaterThan(0)
  })

  it('has functioning action buttons', () => {
    renderWithQueryClient(<ActivitiesTable />)

    // Check that action buttons are present
    const actionButtons = screen.getAllByLabelText(/abrir menú/i)
    expect(actionButtons.length).toBe(2) // One for each activity
  })

  it('shows loading skeleton when loading', () => {
    vi.mocked(useActivitiesApi).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
      refetch: vi.fn(),
      toggleActivityStatus: mockToggleActivityStatus,
      deleteActivity: mockDeleteActivity,
      duplicateActivity: mockDuplicateActivity
    })

    renderWithQueryClient(<ActivitiesTable />)

    const skeletons = screen.getAllByRole('cell')
    expect(skeletons.length).toBeGreaterThan(0)
  })

  it('shows error message when there is an error', () => {
    const mockError = new Error('Failed to load activities')
    vi.mocked(useActivitiesApi).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: mockError,
      refetch: vi.fn(),
      toggleActivityStatus: mockToggleActivityStatus,
      deleteActivity: mockDeleteActivity,
      duplicateActivity: mockDuplicateActivity
    })

    renderWithQueryClient(<ActivitiesTable />)

    expect(screen.getByText(/error al cargar las actividades/i)).toBeInTheDocument()
    expect(screen.getByText('Reintentar')).toBeInTheDocument()
  })

  it('shows empty state when no activities found', () => {
    vi.mocked(useActivitiesApi).mockReturnValue({
      data: { ...mockActivitiesData, data: [], total: 0 },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      toggleActivityStatus: mockToggleActivityStatus,
      deleteActivity: mockDeleteActivity,
      duplicateActivity: mockDuplicateActivity
    })

    renderWithQueryClient(<ActivitiesTable />)

    expect(screen.getByText('No hay actividades registradas.')).toBeInTheDocument()
  })

  it('shows pagination when there are multiple pages', () => {
    const multiPageData = {
      ...mockActivitiesData,
      total: 25,
      totalPages: 3
    }

    vi.mocked(useActivitiesApi).mockReturnValue({
      data: multiPageData,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      toggleActivityStatus: mockToggleActivityStatus,
      deleteActivity: mockDeleteActivity,
      duplicateActivity: mockDuplicateActivity
    })

    renderWithQueryClient(<ActivitiesTable />)

    expect(screen.getByText('Anterior')).toBeInTheDocument()
    expect(screen.getByText('Siguiente')).toBeInTheDocument()
    expect(screen.getByText('Mostrando 1 a 2 de 25 actividades')).toBeInTheDocument()
  })
})