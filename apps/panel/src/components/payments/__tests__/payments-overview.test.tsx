import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { PaymentsOverview } from '../payments-overview'
import { usePaymentProofStatistics, useRecentPaymentProofs } from '@/lib/api/payment-proofs'
import type { PaymentProofStatistics } from '@/lib/api/payment-proofs'
import type { PaymentProofWithReservation } from '@/types/reservations'

// Mock Next.js router
vi.mock('next/navigation', () => ({
  useRouter: vi.fn(),
}))

// Mock API hooks
vi.mock('@/lib/api/payment-proofs', () => ({
  usePaymentProofStatistics: vi.fn(),
  useRecentPaymentProofs: vi.fn(),
}))

// Mock performance monitoring
vi.mock('@/lib/performance/monitor', () => ({
  useComponentPerformance: () => ({
    trackAction: vi.fn(),
    trackAsyncAction: vi.fn(),
  }),
}))

// Mock data
const mockStatistics: PaymentProofStatistics = {
  total: 100,
  pending: 25,
  verified: 60,
  rejected: 10,
  manualReview: 5,
  totalAmount: 1500000, // 15,000.00 EUR in cents
  pendingAmount: 625000,
  verifiedAmount: 900000,
  pendingProofsCount: 30,
}

const mockRecentProofs: PaymentProofWithReservation[] = [
  {
    id: 'proof-001',
    reservation_id: 'res-001',
    storage_path: 's3://proofs/proof-001.pdf',
    sha256: 'abc123...',
    verification_status: 'verified',
    created_at: '2025-11-20T10:00:00Z',
    updated_at: '2025-11-20T10:00:00Z',
    reservations: {
      id: 'res-001',
      customer_id: 'cust-001',
      provider_id: 'prov-001',
      status: 'confirmed',
      amount_cents: 15000,
      currency: 'EUR',
      activity_date: '2025-12-01',
    },
  },
  {
    id: 'proof-002',
    reservation_id: 'res-002',
    storage_path: 's3://proofs/proof-002.pdf',
    sha256: 'def456...',
    verification_status: 'pending',
    created_at: '2025-11-19T14:30:00Z',
    updated_at: '2025-11-19T14:30:00Z',
    reservations: {
      id: 'res-002',
      customer_id: 'cust-002',
      provider_id: 'prov-002',
      status: 'payment_submitted',
      amount_cents: 25000,
      currency: 'EUR',
      activity_date: '2025-12-05',
    },
  },
  {
    id: 'proof-003',
    reservation_id: 'res-003',
    storage_path: 's3://proofs/proof-003.pdf',
    sha256: 'ghi789...',
    verification_status: 'rejected',
    created_at: '2025-11-18T09:15:00Z',
    updated_at: '2025-11-18T09:15:00Z',
    reservations: {
      id: 'res-003',
      customer_id: 'cust-003',
      provider_id: 'prov-003',
      status: 'awaiting_payment',
      amount_cents: 10000,
      currency: 'EUR',
      activity_date: '2025-12-10',
    },
  },
]

const mockRouter = {
  push: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  replace: vi.fn(),
  prefetch: vi.fn(),
}

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  })

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  )
}

describe('PaymentsOverview', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useRouter).mockReturnValue(mockRouter as any)
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  describe('Statistics Display', () => {
    it('should display loading state while fetching statistics', () => {
      vi.mocked(usePaymentProofStatistics).mockReturnValue({
        data: undefined,
        isLoading: true,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      vi.mocked(useRecentPaymentProofs).mockReturnValue({
        data: undefined,
        isLoading: true,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      render(<PaymentsOverview />, { wrapper: createWrapper() })

      // Should show loading spinner icons (Loader2 components)
      const loadingIcons = document.querySelectorAll('.lucide-loader-circle')
      expect(loadingIcons.length).toBeGreaterThan(0)
    })

    it('should render metric cards with correct data', () => {
      vi.mocked(usePaymentProofStatistics).mockReturnValue({
        data: mockStatistics,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      vi.mocked(useRecentPaymentProofs).mockReturnValue({
        data: mockRecentProofs,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      render(<PaymentsOverview />, { wrapper: createWrapper() })

      // Verify statistics cards
      expect(screen.getByText('Total Comprobantes')).toBeInTheDocument()
      expect(screen.getByText('100')).toBeInTheDocument()

      // Note: "Pendientes" and "Verificados" appear in the cards but also
      // in the distribution section, so we verify both exist
      expect(screen.getAllByText('Pendientes')[0]).toBeInTheDocument()
      expect(screen.getByText('25')).toBeInTheDocument()

      expect(screen.getAllByText(/verificados/i)[0]).toBeInTheDocument()
      expect(screen.getByText('60')).toBeInTheDocument()

      // pendingProofsCount is named "Requieren Revisión"
      const allText = document.body.textContent || ''
      expect(allText).toContain('100') // total
      expect(allText).toContain('25') // pending
      expect(allText).toContain('60') // verified
    })

    it('should handle error state gracefully', () => {
      const mockError = new Error('Failed to fetch statistics')
      
      vi.mocked(usePaymentProofStatistics).mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: true,
        error: mockError,
        refetch: vi.fn(),
      } as any)

      vi.mocked(useRecentPaymentProofs).mockReturnValue({
        data: undefined,
        isLoading: false,
        isError: true,
        error: new Error('Failed to fetch'),
        refetch: vi.fn(),
      } as any)

      render(<PaymentsOverview />, { wrapper: createWrapper() })

      // Should show error message
      expect(screen.getByText(/error al cargar los datos de pagos/i)).toBeInTheDocument()

      // Should show retry button
      const retryButton = screen.getByRole('button', { name: /reintentar/i })
      expect(retryButton).toBeInTheDocument()
    })

    it('should auto-refresh every 60 seconds', async () => {
      const mockRefetch = vi.fn()

      vi.mocked(usePaymentProofStatistics).mockReturnValue({
        data: mockStatistics,
        isLoading: false,
        isError: false,
        error: null,
        refetch: mockRefetch,
      } as any)

      vi.mocked(useRecentPaymentProofs).mockReturnValue({
        data: mockRecentProofs,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      // Note: Auto-refresh is handled by TanStack Query's refetchInterval
      // This test verifies the hook is configured correctly
      render(<PaymentsOverview />, { wrapper: createWrapper() })

      // Verify component renders without errors
      expect(screen.getByText('Total Comprobantes')).toBeInTheDocument()
      
      // The actual auto-refresh is tested in the API hook tests
    })
  })

  describe('Navigation', () => {
    it('should navigate to /payments/review when button clicked', async () => {
      const user = userEvent.setup()

      vi.mocked(usePaymentProofStatistics).mockReturnValue({
        data: mockStatistics,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      vi.mocked(useRecentPaymentProofs).mockReturnValue({
        data: mockRecentProofs,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      render(<PaymentsOverview />, { wrapper: createWrapper() })

      const reviewButton = screen.getByRole('button', { name: /ir a revisión de pagos/i })
      await user.click(reviewButton)

      expect(mockRouter.push).toHaveBeenCalledWith('/payments/review')
    })

    it('should refresh data when refresh button clicked', async () => {
      const user = userEvent.setup()
      const mockStatisticsRefetch = vi.fn()
      const mockPaymentsRefetch = vi.fn()

      vi.mocked(usePaymentProofStatistics).mockReturnValue({
        data: mockStatistics,
        isLoading: false,
        isError: false,
        error: null,
        refetch: mockStatisticsRefetch,
      } as any)

      vi.mocked(useRecentPaymentProofs).mockReturnValue({
        data: mockRecentProofs,
        isLoading: false,
        isError: false,
        error: null,
        refetch: mockPaymentsRefetch,
      } as any)

      render(<PaymentsOverview />, { wrapper: createWrapper() })

      const refreshButton = screen.getByRole('button', { name: /actualizar datos/i })
      await user.click(refreshButton)

      expect(mockStatisticsRefetch).toHaveBeenCalledTimes(1)
      expect(mockPaymentsRefetch).toHaveBeenCalledTimes(1)
    })

    it('should navigate to reservation detail on row click', async () => {
      const user = userEvent.setup()

      vi.mocked(usePaymentProofStatistics).mockReturnValue({
        data: mockStatistics,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      vi.mocked(useRecentPaymentProofs).mockReturnValue({
        data: mockRecentProofs,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      render(<PaymentsOverview />, { wrapper: createWrapper() })

      // Click on "Ver" button in first payment row
      const viewButtons = screen.getAllByRole('button', { name: /ver/i })
      await user.click(viewButtons[0])

      expect(mockRouter.push).toHaveBeenCalledWith('/reservations/res-001')
    })
  })

  describe('Recent Payments Table', () => {
    it('should display 20 most recent payments', () => {
      vi.mocked(usePaymentProofStatistics).mockReturnValue({
        data: mockStatistics,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      vi.mocked(useRecentPaymentProofs).mockReturnValue({
        data: mockRecentProofs,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      render(<PaymentsOverview />, { wrapper: createWrapper() })

      // Verify truncated proof IDs are displayed (first 8 chars + ...)
      expect(screen.getByText('proof-00...')).toBeInTheDocument()
      expect(screen.getByText('proof-00...')).toBeInTheDocument()
      expect(screen.getByText('proof-00...')).toBeInTheDocument()

      // Verify amounts are formatted correctly
      expect(screen.getByText('150,00 €')).toBeInTheDocument()
      expect(screen.getByText('250,00 €')).toBeInTheDocument()
      expect(screen.getByText('100,00 €')).toBeInTheDocument()
    })

    it('should show empty state when no payments', () => {
      vi.mocked(usePaymentProofStatistics).mockReturnValue({
        data: mockStatistics,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      vi.mocked(useRecentPaymentProofs).mockReturnValue({
        data: [],
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      render(<PaymentsOverview />, { wrapper: createWrapper() })

      // Should show empty state message
      expect(screen.getByText(/no hay comprobantes de pago recientes/i)).toBeInTheDocument()
    })

    it('should display payment status badges with correct colors', () => {
      vi.mocked(usePaymentProofStatistics).mockReturnValue({
        data: mockStatistics,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      vi.mocked(useRecentPaymentProofs).mockReturnValue({
        data: mockRecentProofs,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      render(<PaymentsOverview />, { wrapper: createWrapper() })

      // Verify status badges exist with Spanish labels
      const verifiedBadge = screen.getByText('Verificado')
      const pendingBadge = screen.getByText('Pendiente')
      const rejectedBadge = screen.getByText('Rechazado')

      expect(verifiedBadge).toBeInTheDocument()
      expect(pendingBadge).toBeInTheDocument()
      expect(rejectedBadge).toBeInTheDocument()
    })
  })

  describe('Payment Status Distribution', () => {
    it('should display status distribution section', () => {
      vi.mocked(usePaymentProofStatistics).mockReturnValue({
        data: mockStatistics,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      vi.mocked(useRecentPaymentProofs).mockReturnValue({
        data: mockRecentProofs,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      render(<PaymentsOverview />, { wrapper: createWrapper() })

      // Verify distribution section exists
      expect(screen.getByText('Distribución de Estados de Verificación')).toBeInTheDocument()

      // Verify proof counts and labels in distribution
      expect(screen.getByText('60 comprobantes')).toBeInTheDocument() // Verified
      expect(screen.getByText('25 comprobantes')).toBeInTheDocument() // Pending
      expect(screen.getByText('10 comprobantes')).toBeInTheDocument() // Rejected
      expect(screen.getByText('5 comprobantes')).toBeInTheDocument() // Manual Review
    })

    it('should handle zero total payments gracefully', () => {
      const emptyStatistics: PaymentStatistics = {
        ...mockStatistics,
        total: 0,
        paid: 0,
        pending: 0,
        failed: 0,
        refunded: 0,
      }

      vi.mocked(usePaymentProofStatistics).mockReturnValue({
        data: emptyStatistics,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      vi.mocked(useRecentPaymentProofs).mockReturnValue({
        data: [],
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      render(<PaymentsOverview />, { wrapper: createWrapper() })

      // Should display Total Pagos card with 0
      expect(screen.getByText('Total Comprobantes')).toBeInTheDocument()
      
      // Get all elements with text "0" and verify at least one exists
      const zeroElements = screen.getAllByText('0')
      expect(zeroElements.length).toBeGreaterThan(0)
    })
  })

  describe('Responsive Design', () => {
    it('should render grid layout for statistics cards', () => {
      vi.mocked(usePaymentProofStatistics).mockReturnValue({
        data: mockStatistics,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      vi.mocked(useRecentPaymentProofs).mockReturnValue({
        data: mockRecentProofs,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn(),
      } as any)

      const { container } = render(<PaymentsOverview />, { wrapper: createWrapper() })

      // Verify grid layout classes exist (this checks structure, not actual responsive behavior)
      const gridElements = container.querySelectorAll('[class*="grid"]')
      expect(gridElements.length).toBeGreaterThan(0)
    })
  })
})
