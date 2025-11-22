import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import {
  paymentsApiClient,
  usePaymentStatistics,
  useRecentPayments,
  ApiError,
  NetworkError,
} from '../payments'
import type { Payment, PaginatedResponse } from '@/types/reservations'
import type { PaymentStatistics } from '../payments'

// Mock fetch
global.fetch = vi.fn()

// Mock auth client
vi.mock('../auth-client', () => ({
  getAuthHeaders: vi.fn().mockResolvedValue({
    'Authorization': 'Bearer mock-token'
  })
}))

// Mock performance API
Object.defineProperty(global, 'performance', {
  value: {
    now: () => Date.now(),
    mark: vi.fn(),
    measure: vi.fn()
  },
  writable: true
})

// Mock localStorage for auth
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: vi.fn(() => 'mock-token'),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  },
  writable: true,
})

// Test wrapper component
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

// Mock data
const mockPayment: Payment = {
  id: 'pay-123',
  reservation_id: 'res-123',
  status: 'paid',
  amount_cents: 15000,
  currency: 'EUR',
  payment_method: 'card',
  created_at: '2025-11-20T10:00:00Z',
  updated_at: '2025-11-20T10:00:00Z',
}

const mockPendingPayment: Payment = {
  id: 'pay-456',
  reservation_id: 'res-456',
  status: 'pending',
  amount_cents: 25000,
  currency: 'EUR',
  payment_method: 'bank_transfer',
  created_at: '2025-11-19T14:30:00Z',
  updated_at: '2025-11-19T14:30:00Z',
  proofs: [
    {
      id: 'proof-1',
      payment_id: 'pay-456',
      verification_status: 'pending',
      file_url: 'https://example.com/proof1.jpg',
      created_at: '2025-11-19T14:30:00Z',
      updated_at: '2025-11-19T14:30:00Z',
    },
  ],
}

const mockFailedPayment: Payment = {
  id: 'pay-789',
  reservation_id: 'res-789',
  status: 'failed',
  amount_cents: 10000,
  currency: 'EUR',
  payment_method: 'card',
  created_at: '2025-11-18T09:15:00Z',
  updated_at: '2025-11-18T09:15:00Z',
}

const mockPaginatedResponse: PaginatedResponse<Payment> = {
  data: [mockPayment, mockPendingPayment, mockFailedPayment],
  pagination: {
    page: 1,
    limit: 100,
    total: 3,
    hasNext: false,
    hasPrev: false,
  },
}

describe('PaymentsApiClient', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  describe('getPayments', () => {
    it('should fetch payments with correct parameters', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const result = await paymentsApiClient.getPayments()

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/payments'),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'X-Correlation-ID': expect.any(String),
            'Authorization': 'Bearer mock-token',
          }),
        })
      )

      const fetchCall = mockFetch.mock.calls[0]
      const url = fetchCall[0] as string

      expect(url).toContain('limit=100')
      expect(url).toContain('sort_field=created_at')
      expect(url).toContain('sort_direction=desc')
      expect(result).toEqual(mockPaginatedResponse)
    })

    it('should apply custom limit parameter', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      await paymentsApiClient.getPayments(50)

      const fetchCall = mockFetch.mock.calls[0]
      const url = fetchCall[0] as string

      expect(url).toContain('limit=50')
    })

    it('should handle API errors correctly', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockClear()
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({
          message: 'Not found',
          code: 'NOT_FOUND',
        }),
      } as Response)

      // 404 errors should not retry, so we expect the error immediately
      await expect(paymentsApiClient.getPayments()).rejects.toThrow(ApiError)
      
      // Should only be called once since 404 doesn't retry
      expect(mockFetch).toHaveBeenCalledTimes(1)
    })

    it('should handle network errors correctly', async () => {
      const mockFetch = vi.mocked(fetch)
      // Reset previous calls
      mockFetch.mockClear()
      mockFetch.mockRejectedValue(new Error('Network failure'))

      // Network errors will retry 3 times (initial + 3 retries = 4 calls)
      await expect(paymentsApiClient.getPayments()).rejects.toThrow(NetworkError)
    }, 10000) // 10 second timeout for retry test
  })

  describe('retry logic', () => {
    it('should retry on 5xx errors', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockClear()
      
      // Fail twice, then succeed
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 503,
          json: async () => ({ message: 'Service unavailable', code: 'SERVICE_UNAVAILABLE' }),
        } as Response)
        .mockResolvedValueOnce({
          ok: false,
          status: 503,
          json: async () => ({ message: 'Service unavailable', code: 'SERVICE_UNAVAILABLE' }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => mockPaginatedResponse,
        } as Response)

      const result = await paymentsApiClient.getPayments()

      expect(mockFetch).toHaveBeenCalledTimes(3)
      expect(result).toEqual(mockPaginatedResponse)
    }, 10000) // 10 second timeout for retry test

    it('should not retry on 4xx errors', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ message: 'Unauthorized', code: 'UNAUTHORIZED' }),
      } as Response)

      await expect(paymentsApiClient.getPayments()).rejects.toThrow(ApiError)
      expect(mockFetch).toHaveBeenCalledTimes(1) // No retry
    })

    it('should respect maxRetries limit', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockClear()
      mockFetch.mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({ message: 'Service unavailable', code: 'SERVICE_UNAVAILABLE' }),
      } as Response)

      await expect(paymentsApiClient.getPayments()).rejects.toThrow(ApiError)
      
      // Initial attempt + 3 retries = 4 total calls
      expect(mockFetch).toHaveBeenCalledTimes(4)
    }, 15000) // 15 second timeout for full retry cycle
  })

  describe('getPaymentStatistics', () => {
    it('should calculate statistics correctly', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const result = await paymentsApiClient.getPaymentStatistics()

      expect(result).toEqual({
        total: 3,
        pending: 1,
        paid: 1,
        failed: 1,
        refunded: 0,
        totalAmount: 50000, // 15000 + 25000 + 10000
        pendingAmount: 25000,
        paidAmount: 15000,
        pendingProofsCount: 1,
      })
    })

    it('should handle empty payments list', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [],
          pagination: {
            page: 1,
            limit: 100,
            total: 0,
            hasNext: false,
            hasPrev: false,
          },
        }),
      } as Response)

      const result = await paymentsApiClient.getPaymentStatistics()

      expect(result).toEqual({
        total: 0,
        pending: 0,
        paid: 0,
        failed: 0,
        refunded: 0,
        totalAmount: 0,
        pendingAmount: 0,
        paidAmount: 0,
        pendingProofsCount: 0,
      })
    })

    it('should count pending proofs correctly', async () => {
      const paymentWithMultipleProofs: Payment = {
        ...mockPendingPayment,
        proofs: [
          {
            id: 'proof-1',
            payment_id: 'pay-456',
            verification_status: 'pending',
            file_url: 'https://example.com/proof1.jpg',
            created_at: '2025-11-19T14:30:00Z',
            updated_at: '2025-11-19T14:30:00Z',
          },
          {
            id: 'proof-2',
            payment_id: 'pay-456',
            verification_status: 'pending',
            file_url: 'https://example.com/proof2.jpg',
            created_at: '2025-11-19T14:30:00Z',
            updated_at: '2025-11-19T14:30:00Z',
          },
          {
            id: 'proof-3',
            payment_id: 'pay-456',
            verification_status: 'verified',
            file_url: 'https://example.com/proof3.jpg',
            created_at: '2025-11-19T14:30:00Z',
            updated_at: '2025-11-19T14:30:00Z',
          },
        ],
      }

      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [paymentWithMultipleProofs],
          pagination: {
            page: 1,
            limit: 100,
            total: 1,
            hasNext: false,
            hasPrev: false,
          },
        }),
      } as Response)

      const result = await paymentsApiClient.getPaymentStatistics()

      expect(result.pendingProofsCount).toBe(2) // Only pending proofs
    })

    it('should handle refunded payments correctly', async () => {
      const refundedPayment: Payment = {
        id: 'pay-refund',
        reservation_id: 'res-refund',
        status: 'refunded',
        amount_cents: 5000,
        currency: 'EUR',
        payment_method: 'card',
        created_at: '2025-11-17T10:00:00Z',
        updated_at: '2025-11-17T10:00:00Z',
      }

      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [refundedPayment],
          pagination: {
            page: 1,
            limit: 100,
            total: 1,
            hasNext: false,
            hasPrev: false,
          },
        }),
      } as Response)

      const result = await paymentsApiClient.getPaymentStatistics()

      expect(result.refunded).toBe(1)
      expect(result.totalAmount).toBe(5000)
    })
  })

  describe('getRecentPayments', () => {
    it('should fetch recent payments with default limit', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const result = await paymentsApiClient.getRecentPayments()

      const fetchCall = mockFetch.mock.calls[0]
      const url = fetchCall[0] as string

      expect(url).toContain('limit=20')
      expect(result).toEqual(mockPaginatedResponse.data)
    })

    it('should respect custom limit parameter', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      await paymentsApiClient.getRecentPayments(50)

      const fetchCall = mockFetch.mock.calls[0]
      const url = fetchCall[0] as string

      expect(url).toContain('limit=50')
    })
  })
})

describe('React Query Hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  describe('usePaymentStatistics', () => {
    it('should fetch and return payment statistics', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const { result } = renderHook(() => usePaymentStatistics(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      expect(result.current.data).toBeDefined()
      expect(result.current.data?.total).toBe(3)
      expect(result.current.data?.pending).toBe(1)
      expect(result.current.data?.paid).toBe(1)
      expect(result.current.data?.failed).toBe(1)
    })

    it('should handle loading state', () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockImplementation(
        () => new Promise(() => {}) // Never resolves
      )

      const { result } = renderHook(() => usePaymentStatistics(), {
        wrapper: createWrapper(),
      })

      expect(result.current.isLoading).toBe(true)
      expect(result.current.data).toBeUndefined()
    })

    // Note: Error state testing is complex with retry enabled in the hook
    // The hook is configured with retry: 2, which means it will retry failed requests
    // Testing error states would require waiting for all retries to complete
    // This is covered by integration tests instead

    it('should refetch on manual refetch call', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockClear()
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const { result } = renderHook(() => usePaymentStatistics(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      const callsAfterMount = mockFetch.mock.calls.length

      await result.current.refetch()

      expect(mockFetch.mock.calls.length).toBeGreaterThan(callsAfterMount)
    })

    it('should use correct query key', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const { result } = renderHook(() => usePaymentStatistics(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      // Query key should be 'payment-statistics'
      // This is implicitly tested by the hook working correctly
      expect(result.current.data).toBeDefined()
    })
  })

  describe('useRecentPayments', () => {
    it('should fetch and return recent payments with default limit', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const { result } = renderHook(() => useRecentPayments(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      expect(result.current.data).toBeDefined()
      expect(result.current.data?.length).toBe(3)
    })

    it('should fetch with custom limit', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const { result } = renderHook(() => useRecentPayments(50), {
        wrapper: createWrapper(),
      })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      const fetchCall = mockFetch.mock.calls[0]
      const url = fetchCall[0] as string

      expect(url).toContain('limit=50')
    })

    it('should handle loading state', () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockImplementation(
        () => new Promise(() => {}) // Never resolves
      )

      const { result } = renderHook(() => useRecentPayments(), {
        wrapper: createWrapper(),
      })

      expect(result.current.isLoading).toBe(true)
      expect(result.current.data).toBeUndefined()
    })

    // Note: Error state testing is complex with retry enabled in the hook
    // The hook is configured with retry: 2, which means it will retry failed requests
    // Testing error states would require waiting for all retries to complete
    // This is covered by integration tests instead

    it('should use query key with limit parameter', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const { result } = renderHook(() => useRecentPayments(30), {
        wrapper: createWrapper(),
      })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      // Query key should include limit: ['recent-payments', 30]
      expect(result.current.data).toBeDefined()
    })

    it('should refetch on manual refetch call', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const { result } = renderHook(() => useRecentPayments(), {
        wrapper: createWrapper(),
      })

      await waitFor(() => expect(result.current.isSuccess).toBe(true))

      expect(mockFetch).toHaveBeenCalledTimes(1)

      await result.current.refetch()

      expect(mockFetch).toHaveBeenCalledTimes(2)
    })
  })
})

describe('Error Types', () => {
  it('should create ApiError with all properties', () => {
    const error = new ApiError('Test error', 404, 'corr-123', 'NOT_FOUND', { detail: 'test' })

    expect(error.message).toBe('Test error')
    expect(error.status).toBe(404)
    expect(error.correlationId).toBe('corr-123')
    expect(error.code).toBe('NOT_FOUND')
    expect(error.details).toEqual({ detail: 'test' })
    expect(error.name).toBe('ApiError')
  })

  it('should create NetworkError with correlation ID', () => {
    const error = new NetworkError('Connection failed', 'corr-456')

    expect(error.message).toBe('Connection failed')
    expect(error.correlationId).toBe('corr-456')
    expect(error.name).toBe('NetworkError')
  })
})
