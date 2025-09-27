import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { ReservationsListPage } from '../reservations-list'
import { useReservations } from '@/lib/api/reservations'

// Mock Next.js router
vi.mock('next/navigation', () => ({
  useRouter: vi.fn(),
}))

// Mock API hooks
vi.mock('@/lib/api/reservations', () => ({
  useReservations: vi.fn(),
}))

// Mock performance monitoring
vi.mock('@/lib/performance/monitor', () => ({
  useComponentPerformance: () => ({
    trackAction: vi.fn(),
    trackAsyncAction: vi.fn(),
  }),
}))

// Mock auth components
vi.mock('@/components/auth/protected-route', () => ({
  ConditionalRender: ({ children }: { children: React.ReactNode }) => children,
}))

// Mock debounce hook
vi.mock('@/lib/hooks/use-debounce', () => ({
  useDebounce: (value: string) => value,
}))

// Mock data
const mockReservations = {
  data: [
    {
      id: 'res-123',
      status: 'confirmed',
      customer: {
        name: 'John Doe',
        email: 'john@example.com',
        phone_hash_sha256: 'abc123'
      },
      provider_id: 'provider-1',
      activity_date: '2025-01-15',
      amount_cents: 15000,
      currency: 'EUR',
      created_at: '2024-12-01T10:00:00Z',
      updated_at: '2024-12-01T10:00:00Z'
    },
    {
      id: 'res-456',
      status: 'pending',
      customer: {
        name: 'Jane Smith',
        email: 'jane@example.com',
        phone_hash_sha256: 'def456'
      },
      provider_id: 'provider-2',
      activity_date: '2025-01-20',
      amount_cents: 25000,
      currency: 'EUR',
      created_at: '2024-12-02T10:00:00Z',
      updated_at: '2024-12-02T10:00:00Z'
    }
  ],
  pagination: {
    page: 1,
    limit: 20,
    total: 2,
    hasNext: false,
    hasPrev: false
  }
}

const mockUseReservations = {
  data: mockReservations,
  isLoading: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
}

function renderWithProviders(component: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      {component}
    </QueryClientProvider>
  )
}

describe('ReservationsListPage', () => {
  const mockRouterPush = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(useRouter).mockReturnValue({
      push: mockRouterPush,
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
      replace: vi.fn(),
      prefetch: vi.fn(),
    } as any)

    vi.mocked(useReservations).mockReturnValue(mockUseReservations)
  })

  it('should render reservations list correctly', () => {
    renderWithProviders(<ReservationsListPage />)

    expect(screen.getByText('John Doe')).toBeInTheDocument()
    expect(screen.getByText('Jane Smith')).toBeInTheDocument()
    expect(screen.getByText('€150.00')).toBeInTheDocument()
    expect(screen.getByText('€250.00')).toBeInTheDocument()
  })

  it('should display loading state', () => {
    vi.mocked(useReservations).mockReturnValue({
      ...mockUseReservations,
      isLoading: true,
      data: undefined,
    })

    renderWithProviders(<ReservationsListPage />)

    expect(screen.getByText('Cargando reservas...')).toBeInTheDocument()
  })

  it('should display error state', () => {
    vi.mocked(useReservations).mockReturnValue({
      ...mockUseReservations,
      isError: true,
      error: new Error('Failed to fetch reservations'),
      data: undefined,
    })

    renderWithProviders(<ReservationsListPage />)

    expect(screen.getByText('Error al cargar las reservas')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /reintentar/i })).toBeInTheDocument()
  })

  it('should display empty state when no reservations', () => {
    vi.mocked(useReservations).mockReturnValue({
      ...mockUseReservations,
      data: { ...mockReservations, data: [] },
    })

    renderWithProviders(<ReservationsListPage />)

    expect(screen.getByText('No se encontraron reservas')).toBeInTheDocument()
  })

  it('should filter reservations by customer search', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ReservationsListPage />)

    const searchInput = screen.getByPlaceholderText(/buscar cliente/i)
    await user.type(searchInput, 'John')

    expect(useReservations).toHaveBeenCalledWith(
      expect.objectContaining({
        customer_search: 'John',
      }),
      expect.any(Object),
      expect.any(Object),
      expect.any(Object)
    )
  })

  it('should filter reservations by status', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ReservationsListPage />)

    // Updated to work with Select component instead of DropdownMenu
    const statusFilter = screen.getByRole('combobox', { name: /estado/i })
    await user.click(statusFilter)

    const confirmedOption = screen.getByRole('option', { name: /confirmado/i })
    await user.click(confirmedOption)

    expect(useReservations).toHaveBeenCalledWith(
      expect.objectContaining({
        status: expect.arrayContaining(['confirmed']),
      }),
      expect.any(Object),
      expect.any(Object),
      expect.any(Object)
    )
  })

  it('should handle sorting changes', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ReservationsListPage />)

    const amountHeader = screen.getByRole('button', { name: /monto/i })
    await user.click(amountHeader)

    expect(useReservations).toHaveBeenCalledWith(
      expect.any(Object),
      expect.any(Object),
      expect.objectContaining({
        field: 'amount_cents',
        direction: 'asc',
      }),
      expect.any(Object)
    )
  })

  it('should navigate to reservation detail on row click', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ReservationsListPage />)

    const viewButton = screen.getAllByText('Ver detalles')[0]
    await user.click(viewButton)

    expect(mockRouterPush).toHaveBeenCalledWith('/reservations/res-123')
  })

  it('should handle pagination correctly', async () => {
    const user = userEvent.setup()
    const mockPaginatedData = {
      ...mockReservations,
      pagination: {
        ...mockReservations.pagination,
        hasNext: true,
        total: 50
      }
    }

    vi.mocked(useReservations).mockReturnValue({
      ...mockUseReservations,
      data: mockPaginatedData,
    })

    renderWithProviders(<ReservationsListPage />)

    const nextButton = screen.getByRole('button', { name: /página siguiente/i })
    expect(nextButton).not.toBeDisabled()

    await user.click(nextButton)

    expect(useReservations).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({
        page: expect.any(Number),
      }),
      expect.any(Object),
      expect.any(Object)
    )
  })

  it('should refresh data when refresh button is clicked', async () => {
    const user = userEvent.setup()
    const mockRefetch = vi.fn()

    vi.mocked(useReservations).mockReturnValue({
      ...mockUseReservations,
      refetch: mockRefetch,
    })

    renderWithProviders(<ReservationsListPage />)

    const refreshButton = screen.getByRole('button', { name: /actualizar/i })
    await user.click(refreshButton)

    expect(mockRefetch).toHaveBeenCalled()
  })

  it('should copy reservation ID to clipboard', async () => {
    const user = userEvent.setup()
    const mockWriteText = vi.fn()

    Object.assign(navigator, {
      clipboard: {
        writeText: mockWriteText,
      },
    })

    renderWithProviders(<ReservationsListPage />)

    const actionButton = screen.getAllByRole('button', { name: /abrir menú/i })[0]
    await user.click(actionButton)

    const copyButton = screen.getByText('Copiar ID')
    await user.click(copyButton)

    expect(mockWriteText).toHaveBeenCalledWith('res-123')
  })

  it('should handle date range filtering', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ReservationsListPage />)

    const dateFromInput = screen.getByLabelText(/fecha desde/i)
    const dateToInput = screen.getByLabelText(/fecha hasta/i)

    await user.type(dateFromInput, '2025-01-01')
    await user.type(dateToInput, '2025-01-31')

    expect(useReservations).toHaveBeenCalledWith(
      expect.objectContaining({
        date_from: '2025-01-01',
        date_to: '2025-01-31',
      }),
      expect.any(Object),
      expect.any(Object),
      expect.any(Object)
    )
  })

  it('should handle provider filtering', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ReservationsListPage />)

    // Updated to work with Select component
    const providerFilter = screen.getByRole('combobox', { name: /proveedor/i })
    await user.click(providerFilter)

    const providerOption = screen.getByRole('option', { name: /proveedor a/i })
    await user.click(providerOption)

    expect(useReservations).toHaveBeenCalledWith(
      expect.objectContaining({
        provider_id: 'provider-1',
      }),
      expect.any(Object),
      expect.any(Object),
      expect.any(Object)
    )
  })

  it('should clear all filters when clear button is clicked', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ReservationsListPage />)

    // First set some filters
    const searchInput = screen.getByPlaceholderText(/buscar cliente/i)
    await user.type(searchInput, 'John')

    // Then clear them
    const clearButton = screen.getByRole('button', { name: /limpiar filtros/i })
    await user.click(clearButton)

    expect(useReservations).toHaveBeenCalledWith(
      {},
      expect.any(Object),
      expect.any(Object),
      expect.any(Object)
    )
  })

  it('should display correct status badges', () => {
    renderWithProviders(<ReservationsListPage />)

    expect(screen.getByText('Confirmado')).toBeInTheDocument()
    expect(screen.getByText('Pendiente')).toBeInTheDocument()
  })

  it('should format currency correctly', () => {
    renderWithProviders(<ReservationsListPage />)

    expect(screen.getByText('€150.00')).toBeInTheDocument()
    expect(screen.getByText('€250.00')).toBeInTheDocument()
  })

  it('should format dates correctly', () => {
    renderWithProviders(<ReservationsListPage />)

    expect(screen.getByText('15/1/2025')).toBeInTheDocument() // activity_date
    expect(screen.getByText('20/1/2025')).toBeInTheDocument() // activity_date
  })

  it('should handle column visibility changes', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ReservationsListPage />)

    const columnsButton = screen.getByRole('button', { name: /columnas/i })
    await user.click(columnsButton)

    const customerColumn = screen.getByRole('menuitemcheckbox', { name: /cliente/i })
    await user.click(customerColumn)

    // Customer column should be hidden
    await waitFor(() => {
      expect(screen.queryByText('Cliente')).not.toBeInTheDocument()
    })
  })
})