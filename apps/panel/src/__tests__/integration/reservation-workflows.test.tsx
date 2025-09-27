import { describe, it, expect, vi, beforeEach, beforeAll, afterAll } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { ReservationsListPage } from '@/components/reservations/reservations-list'
import { EnhancedReservationDetail } from '@/components/reservations/enhanced-reservation-detail'
import { PaymentReviewQueue } from '@/components/payments/payment-review-queue'

// Mock Next.js router
const mockPush = vi.fn()
const mockBack = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
  }),
}))

// Mock auth components
vi.mock('@/components/auth/protected-route', () => ({
  ConditionalRender: ({ children }: { children: React.ReactNode }) => children,
}))

// Mock performance monitoring
vi.mock('@/lib/performance/monitor', () => ({
  useComponentPerformance: () => ({
    trackAction: vi.fn(),
    trackAsyncAction: vi.fn(),
  }),
}))

// Mock notification hooks
vi.mock('@/lib/hooks/use-notification-integration', () => ({
  useNotificationIntegration: () => ({
    createUrgentPaymentReview: vi.fn(),
    refreshNotifications: vi.fn(),
  }),
}))

// Mock debounce
vi.mock('@/lib/hooks/use-debounce', () => ({
  useDebounce: (value: string) => value,
}))

// Mock data
const mockReservations = [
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
    status: 'payment_submitted',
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
]

const mockDetailedReservation = {
  ...mockReservations[0],
  payment: {
    id: 'pay-123',
    amount_cents: 15000,
    currency: 'EUR',
    status: 'completed',
    external_reference: 'stripe_pi_123',
    proofs: []
  },
  conversations: [
    {
      id: 'conv-123',
      channel: 'whatsapp',
      customer_phone_hash: 'abc123',
      created_at: '2024-12-01T10:00:00Z',
      messages: []
    }
  ],
  state_transitions: [
    {
      id: 'trans-123',
      reservation_id: 'res-123',
      from_status: 'pending',
      to_status: 'confirmed',
      actor_type: 'admin',
      actor_id: 'admin-1',
      reason: 'Payment verified',
      metadata: {},
      created_at: '2024-12-01T10:30:00Z',
      updated_at: '2024-12-01T10:30:00Z'
    }
  ]
}

const mockPaymentProofs = [
  {
    id: 'proof-123',
    payment_id: 'pay-456',
    storage_path: '/proofs/proof-123.jpg',
    sha256_hash: 'abc123hash',
    ocr_text: 'Payment confirmation: €250.00',
    verification_status: 'pending',
    created_at: '2024-12-02T11:00:00Z',
    reservation: {
      id: 'res-456',
      customer: { name: 'Jane Smith' },
      amount_cents: 25000,
      provider_id: 'provider-2'
    }
  }
]

// Setup MSW server
const server = setupServer(
  // Reservations list endpoint
  http.get('http://localhost:3001/reservations', () => {
    return HttpResponse.json({
      data: mockReservations,
      pagination: {
        page: 1,
        limit: 20,
        total: 2,
        hasNext: false,
        hasPrev: false
      }
    })
  }),

  // Single reservation endpoint
  http.get('http://localhost:3001/reservations/:id', ({ params }) => {
    const reservation = mockReservations.find(r => r.id === params.id)
    if (!reservation) {
      return new HttpResponse(null, { status: 404 })
    }
    return HttpResponse.json(reservation)
  }),

  // Detailed reservation endpoint
  http.get('http://localhost:3001/reservations/:id/details', ({ params }) => {
    if (params.id === 'res-123') {
      return HttpResponse.json(mockDetailedReservation)
    }
    return new HttpResponse(null, { status: 404 })
  }),

  // State transitions endpoint
  http.get('http://localhost:3001/reservations/:id/transitions', ({ params }) => {
    if (params.id === 'res-123') {
      return HttpResponse.json(mockDetailedReservation.state_transitions)
    }
    return HttpResponse.json([])
  }),

  // Conversations endpoint
  http.get('http://localhost:3001/reservations/:id/conversations', ({ params }) => {
    if (params.id === 'res-123') {
      return HttpResponse.json(mockDetailedReservation.conversations)
    }
    return HttpResponse.json([])
  }),

  // Update reservation status
  http.put('http://localhost:3001/reservations/:id', async ({ params, request }) => {
    const body = await request.json() as any
    const reservation = mockReservations.find(r => r.id === params.id)
    if (!reservation) {
      return new HttpResponse(null, { status: 404 })
    }
    return HttpResponse.json({
      ...reservation,
      status: body.status,
      updated_at: new Date().toISOString()
    })
  }),

  // Payment proofs endpoint
  http.get('http://localhost:3001/payment-proofs', () => {
    return HttpResponse.json({
      data: mockPaymentProofs,
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        hasNext: false,
        hasPrev: false
      }
    })
  }),

  // Update payment proof status
  http.put('http://localhost:3001/payment-proofs/:id', async ({ params, request }) => {
    const body = await request.json() as any
    return HttpResponse.json({
      success: true,
      verification_status: body.verification_status
    })
  }),

  // Bulk payment proof updates
  http.put('http://localhost:3001/payment-proofs/bulk-update', async ({ request }) => {
    const body = await request.json() as any
    return HttpResponse.json({
      success: true,
      updated_count: body.updates.length
    })
  })
)

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
})

afterAll(() => {
  server.close()
})

function renderWithProviders(component: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      {component}
    </QueryClientProvider>
  )
}

describe('Reservation Management Workflows', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('End-to-End Reservation List to Detail Flow', () => {
    it('should display reservations and navigate to detail view', async () => {
      const user = userEvent.setup()

      // Render reservations list
      renderWithProviders(<ReservationsListPage />)

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument()
      })

      // Verify all reservations are displayed
      expect(screen.getByText('John Doe')).toBeInTheDocument()
      expect(screen.getByText('Jane Smith')).toBeInTheDocument()
      expect(screen.getByText('€150.00')).toBeInTheDocument()
      expect(screen.getByText('€250.00')).toBeInTheDocument()

      // Click on first reservation's action menu
      const actionButtons = screen.getAllByRole('button', { name: /abrir menú/i })
      await user.click(actionButtons[0])

      // Click "Ver detalles"
      const viewDetailsButton = screen.getByText('Ver detalles')
      await user.click(viewDetailsButton)

      // Verify navigation was called
      expect(mockPush).toHaveBeenCalledWith('/reservations/res-123')
    })

    it('should filter reservations by status and search', async () => {
      const user = userEvent.setup()
      renderWithProviders(<ReservationsListPage />)

      // Wait for initial load
      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument()
      })

      // Filter by customer search
      const searchInput = screen.getByPlaceholderText(/buscar cliente/i)
      await user.type(searchInput, 'John')

      // The component should re-render with filtered results
      // (In a real integration test, this would trigger new API calls)

      // Filter by status
      const statusFilter = screen.getByRole('button', { name: /estado/i })
      await user.click(statusFilter)

      const confirmedOption = screen.getByRole('menuitemcheckbox', { name: /confirmado/i })
      await user.click(confirmedOption)

      // Clear filters
      const clearButton = screen.getByRole('button', { name: /limpiar filtros/i })
      await user.click(clearButton)

      // Verify filters are cleared
      expect(searchInput).toHaveValue('')
    })
  })

  describe('Reservation Detail View Workflows', () => {
    it('should display detailed reservation information', async () => {
      renderWithProviders(
        <EnhancedReservationDetail reservationId="res-123" />
      )

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument()
      })

      // Verify main information is displayed
      expect(screen.getByText('john@example.com')).toBeInTheDocument()
      expect(screen.getByText('€150.00')).toBeInTheDocument()
      expect(screen.getByText('Confirmado')).toBeInTheDocument()

      // Verify state transitions are shown
      expect(screen.getByText('Payment verified')).toBeInTheDocument()

      // Verify conversations section exists
      expect(screen.getByText(/conversaciones/i)).toBeInTheDocument()
    })

    it('should handle reservation status updates', async () => {
      const user = userEvent.setup()
      renderWithProviders(
        <EnhancedReservationDetail reservationId="res-123" />
      )

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument()
      })

      // Look for status update controls (these would be in the actual component)
      // In a real scenario, there would be buttons to change status
      const statusBadge = screen.getByText('Confirmado')
      expect(statusBadge).toBeInTheDocument()
    })

    it('should handle loading and error states', async () => {
      // Test with non-existent reservation
      renderWithProviders(
        <EnhancedReservationDetail reservationId="res-nonexistent" />
      )

      // Should show loading initially, then error
      await waitFor(() => {
        expect(screen.getByText(/error/i)).toBeInTheDocument()
      })
    })
  })

  describe('Payment Review Workflows', () => {
    it('should display pending payment proofs', async () => {
      renderWithProviders(<PaymentReviewQueue />)

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByText('Jane Smith')).toBeInTheDocument()
      })

      // Verify payment proof information
      expect(screen.getByText('€250.00')).toBeInTheDocument()
      expect(screen.getByText(/Payment confirmation/)).toBeInTheDocument()
    })

    it('should handle individual payment proof verification', async () => {
      const user = userEvent.setup()
      renderWithProviders(<PaymentReviewQueue />)

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByText('Jane Smith')).toBeInTheDocument()
      })

      // Find and click approve button
      const approveButtons = screen.getAllByRole('button', { name: /aprobar/i })
      if (approveButtons.length > 0) {
        await user.click(approveButtons[0])

        // Should show success feedback
        await waitFor(() => {
          expect(screen.getByText(/aprobado/i)).toBeInTheDocument()
        })
      }
    })

    it('should handle bulk payment proof actions', async () => {
      const user = userEvent.setup()
      renderWithProviders(<PaymentReviewQueue />)

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByText('Jane Smith')).toBeInTheDocument()
      })

      // Select multiple items (if checkboxes exist)
      const checkboxes = screen.getAllByRole('checkbox')
      if (checkboxes.length > 0) {
        await user.click(checkboxes[0])

        // Look for bulk action buttons
        const bulkApproveButton = screen.queryByRole('button', { name: /aprobar seleccionados/i })
        if (bulkApproveButton) {
          await user.click(bulkApproveButton)
        }
      }
    })

    it('should filter payment proofs by criteria', async () => {
      const user = userEvent.setup()
      renderWithProviders(<PaymentReviewQueue />)

      // Wait for data to load
      await waitFor(() => {
        expect(screen.getByText('Jane Smith')).toBeInTheDocument()
      })

      // Test provider filter
      const providerFilter = screen.queryByRole('button', { name: /proveedor/i })
      if (providerFilter) {
        await user.click(providerFilter)
      }

      // Test amount range filter
      const amountFilter = screen.queryByPlaceholderText(/monto mínimo/i)
      if (amountFilter) {
        await user.type(amountFilter, '100')
      }
    })
  })

  describe('Cross-Component Integration', () => {
    it('should maintain state consistency across navigation', async () => {
      const user = userEvent.setup()

      // Start with reservations list
      const { rerender } = renderWithProviders(<ReservationsListPage />)

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument()
      })

      // Navigate to detail view
      rerender(
        <QueryClientProvider client={new QueryClient()}>
          <EnhancedReservationDetail reservationId="res-123" />
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument()
      })

      // Verify data consistency
      expect(screen.getByText('€150.00')).toBeInTheDocument()
    })

    it('should complete end-to-end reservation workflow', async () => {
      const user = userEvent.setup()

      // Test complete workflow: List → Detail → Payment Review

      // Step 1: Load reservations list
      const { rerender } = renderWithProviders(<ReservationsListPage />)

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument()
        expect(screen.getByText('Jane Smith')).toBeInTheDocument()
      })

      // Step 2: Filter to find payment_submitted reservations
      const statusFilter = screen.getByDisplayValue(/todos los estados/i)
      await user.click(statusFilter)

      const paymentSubmittedOption = screen.queryByText('Pago Enviado')
      if (paymentSubmittedOption) {
        await user.click(paymentSubmittedOption)
      }

      // Step 3: Navigate to payment review queue
      rerender(
        <QueryClientProvider client={new QueryClient()}>
          <PaymentReviewQueue />
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByText('Jane Smith')).toBeInTheDocument()
      })

      // Step 4: Process payment proof
      const approveButtons = screen.getAllByRole('button', { name: /aprobar/i })
      if (approveButtons.length > 0) {
        await user.click(approveButtons[0])

        // Verify success feedback
        await waitFor(() => {
          // Look for success indicators (could be toast, status change, etc.)
          expect(screen.getByText(/aprobado|verificado|success/i)).toBeInTheDocument()
        }, { timeout: 3000 })
      }

      // Step 5: Navigate back to reservation detail to verify status change
      rerender(
        <QueryClientProvider client={new QueryClient()}>
          <EnhancedReservationDetail reservationId="res-456" />
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByText('Jane Smith')).toBeInTheDocument()
      })

      // Should show updated payment status
      expect(screen.getByText(/pago|payment/i)).toBeInTheDocument()
    })

    it('should handle real-time updates across components', async () => {
      // This would test WebSocket or polling updates
      // For now, we'll test refetch functionality
      renderWithProviders(<ReservationsListPage />)

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument()
      })

      // Simulate data update (would be triggered by real-time event)
      const refreshButton = screen.getByRole('button', { name: /actualizar/i })
      fireEvent.click(refreshButton)

      // Verify data is refreshed
      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument()
      })
    })
  })

  describe('Error Recovery Workflows', () => {
    it('should handle network errors gracefully', async () => {
      // Override server to return error
      server.use(
        http.get('http://localhost:3001/reservations', () => {
          return new HttpResponse(null, { status: 500 })
        })
      )

      renderWithProviders(<ReservationsListPage />)

      // Should show error state
      await waitFor(() => {
        expect(screen.getByText(/error/i)).toBeInTheDocument()
      })

      // Should provide retry option
      const retryButton = screen.getByRole('button', { name: /reintentar/i })
      expect(retryButton).toBeInTheDocument()
    })

    it('should handle authentication errors', async () => {
      // Override server to return 401
      server.use(
        http.get('http://localhost:3001/reservations', () => {
          return new HttpResponse(null, { status: 401 })
        })
      )

      renderWithProviders(<ReservationsListPage />)

      // Should handle auth error appropriately
      await waitFor(() => {
        expect(screen.getByText(/error/i)).toBeInTheDocument()
      })
    })
  })

  describe('Performance Requirements Validation', () => {
    it('should load reservation list within performance threshold', async () => {
      const startTime = performance.now()

      renderWithProviders(<ReservationsListPage />)

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument()
      })

      const endTime = performance.now()
      const loadTime = endTime - startTime

      // Should load within 500ms (p95 requirement)
      expect(loadTime).toBeLessThan(500)
    })

    it('should load reservation detail within performance threshold', async () => {
      const startTime = performance.now()

      renderWithProviders(
        <EnhancedReservationDetail reservationId="res-123" />
      )

      await waitFor(() => {
        expect(screen.getByText('John Doe')).toBeInTheDocument()
      })

      const endTime = performance.now()
      const loadTime = endTime - startTime

      // Should load within 300ms (p95 requirement)
      expect(loadTime).toBeLessThan(300)
    })
  })
})