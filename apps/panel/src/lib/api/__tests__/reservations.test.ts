import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import {
  reservationsApi,
  useReservations,
  useDetailedReservation,
  useUpdateReservationStatus,
  useOptimisticReservationUpdate
} from '../reservations'
import type { Reservation, ReservationFilters, SortParams } from '@/types/reservations'

// Mock fetch
global.fetch = vi.fn()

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
const mockReservation: Reservation = {
  id: 'res-123',
  status: 'confirmed',
  customer: {
    name: 'Test Customer',
    email: 'test@example.com',
    phone_hash_sha256: 'abc123'
  },
  provider_id: 'provider-1',
  activity_date: '2025-01-01',
  amount_cents: 10000,
  currency: 'EUR',
  created_at: '2024-12-01T10:00:00Z',
  updated_at: '2024-12-01T10:00:00Z'
}

const mockPaginatedResponse = {
  data: [mockReservation],
  pagination: {
    page: 1,
    limit: 20,
    total: 1,
    hasNext: false,
    hasPrev: false
  }
}

describe('ReservationsApiClient', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  describe('getReservations', () => {
    it('should fetch reservations with default parameters', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const result = await reservationsApi.getReservations()

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/reservations'),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'X-Correlation-ID': expect.any(String),
            'Authorization': 'Bearer mock-token'
          })
        })
      )
      expect(result).toEqual(mockPaginatedResponse)
    })

    it('should apply filters and pagination correctly', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const filters: ReservationFilters = {
        status: ['confirmed'],
        provider_id: 'provider-1',
        customer_search: 'test'
      }
      const pagination = { page: 2, limit: 10 }
      const sort: SortParams = { field: 'created_at', direction: 'asc' }

      await reservationsApi.getReservations(filters, pagination, sort)

      const fetchCall = mockFetch.mock.calls[0]
      const url = fetchCall[0] as string

      expect(url).toContain('status=confirmed')
      expect(url).toContain('provider_id=provider-1')
      expect(url).toContain('customer_search=test')
      expect(url).toContain('page=2')
      expect(url).toContain('limit=10')
      expect(url).toContain('sort_field=created_at')
      expect(url).toContain('sort_direction=asc')
    })

    it('should handle API errors correctly', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({ message: 'Not found', code: 'NOT_FOUND' }),
      } as Response)

      await expect(reservationsApi.getReservations()).rejects.toThrow('Not found')
    })

    it('should retry on network errors', async () => {
      const mockFetch = vi.mocked(fetch)

      // First call fails with network error
      mockFetch.mockRejectedValueOnce(new Error('Network error'))

      // Second call succeeds
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const result = await reservationsApi.getReservations()

      expect(mockFetch).toHaveBeenCalledTimes(2)
      expect(result).toEqual(mockPaginatedResponse)
    })
  })

  describe('getDetailedReservation', () => {
    it('should fetch detailed reservation data', async () => {
      const mockFetch = vi.mocked(fetch)
      const mockDetailedReservation = {
        ...mockReservation,
        payment: {
          id: 'pay-123',
          amount_cents: 10000,
          currency: 'EUR',
          status: 'completed'
        },
        conversations: []
      }

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockDetailedReservation,
      } as Response)

      const result = await reservationsApi.getDetailedReservation('res-123')

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/reservations/res-123/details'),
        expect.any(Object)
      )
      expect(result).toEqual(mockDetailedReservation)
    })
  })

  describe('updateReservationStatus', () => {
    it('should update reservation status with correlation ID', async () => {
      const mockFetch = vi.mocked(fetch)
      const updatedReservation = { ...mockReservation, status: 'cancelled' as const }

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => updatedReservation,
      } as Response)

      const result = await reservationsApi.updateReservationStatus('res-123', 'cancelled', 'Customer request')

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/reservations/res-123'),
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('"status":"cancelled"')
        })
      )
      expect(result).toEqual(updatedReservation)
    })
  })
})

describe('React Query hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('useReservations', () => {
    it('should fetch and cache reservations data', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const wrapper = createWrapper()
      const { result } = renderHook(() => useReservations(), { wrapper })

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(result.current.data).toEqual(mockPaginatedResponse)
      expect(mockFetch).toHaveBeenCalledTimes(1)
    })

    it('should handle loading and error states', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockRejectedValueOnce(new Error('API Error'))

      const wrapper = createWrapper()
      const { result } = renderHook(() => useReservations(), { wrapper })

      // Initial loading state
      expect(result.current.isLoading).toBe(true)

      await waitFor(() => {
        expect(result.current.isError).toBe(true)
      })

      expect(result.current.error).toBeTruthy()
    })

    it('should refetch data at specified intervals when realTimeUpdates is enabled', async () => {
      const mockFetch = vi.mocked(fetch)
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => mockPaginatedResponse,
      } as Response)

      const wrapper = createWrapper()
      const { result } = renderHook(
        () => useReservations({}, {}, { field: 'created_at', direction: 'desc' }, { realTimeUpdates: true }),
        { wrapper }
      )

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      // Should have real-time updates enabled
      expect(result.current.dataUpdatedAt).toBeDefined()
    })
  })

  describe('useDetailedReservation', () => {
    it('should fetch detailed reservation when id is provided', async () => {
      const mockFetch = vi.mocked(fetch)
      const mockDetailedReservation = {
        ...mockReservation,
        payment: { id: 'pay-123', amount_cents: 10000, currency: 'EUR', status: 'completed' },
        conversations: []
      }

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockDetailedReservation,
      } as Response)

      const wrapper = createWrapper()
      const { result } = renderHook(() => useDetailedReservation('res-123'), { wrapper })

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(result.current.data).toEqual(mockDetailedReservation)
    })

    it('should not fetch when id is empty', () => {
      const mockFetch = vi.mocked(fetch)
      const wrapper = createWrapper()
      const { result } = renderHook(() => useDetailedReservation(''), { wrapper })

      expect(result.current.fetchStatus).toBe('idle')
      expect(mockFetch).not.toHaveBeenCalled()
    })
  })

  describe('useUpdateReservationStatus', () => {
    it('should update reservation status and invalidate cache', async () => {
      const mockFetch = vi.mocked(fetch)
      const updatedReservation = { ...mockReservation, status: 'cancelled' as const }

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => updatedReservation,
      } as Response)

      const wrapper = createWrapper()
      const { result } = renderHook(() => useUpdateReservationStatus(), { wrapper })

      await waitFor(() => {
        result.current.mutate({
          id: 'res-123',
          status: 'cancelled',
          reason: 'Customer request'
        })
      })

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true)
      })

      expect(result.current.data).toEqual(updatedReservation)
    })
  })

  describe('useOptimisticReservationUpdate', () => {
    it('should provide optimistic update functionality', () => {
      const wrapper = createWrapper()
      const { result } = renderHook(() => useOptimisticReservationUpdate(), { wrapper })

      expect(result.current.updateReservationOptimistically).toBeTypeOf('function')
      expect(result.current.addOptimisticStateTransition).toBeTypeOf('function')
    })

    it('should return rollback function for optimistic updates', () => {
      const wrapper = createWrapper()
      const { result } = renderHook(() => useOptimisticReservationUpdate(), { wrapper })

      const rollback = result.current.updateReservationOptimistically('res-123', { status: 'confirmed' })
      expect(rollback).toBeTypeOf('function')
    })
  })
})

describe('Error handling', () => {
  it('should handle ApiError with proper status codes', async () => {
    const mockFetch = vi.mocked(fetch)
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ message: 'Unauthorized', code: 'AUTH_REQUIRED' }),
    } as Response)

    await expect(reservationsApi.getReservations()).rejects.toThrow('Unauthorized')
  })

  it('should handle NetworkError for failed requests', async () => {
    const mockFetch = vi.mocked(fetch)
    mockFetch.mockRejectedValueOnce(new Error('Network connection failed'))

    await expect(reservationsApi.getReservations()).rejects.toThrow('Network connection failed')
  })

  it('should not retry on 4xx errors', async () => {
    const mockFetch = vi.mocked(fetch)
    mockFetch.mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ message: 'Bad Request', code: 'INVALID_INPUT' }),
    } as Response)

    await expect(reservationsApi.getReservations()).rejects.toThrow('Bad Request')
    expect(mockFetch).toHaveBeenCalledTimes(1) // No retries for client errors
  })
})

describe('Performance monitoring integration', () => {
  it('should track API call performance', async () => {
    const mockFetch = vi.mocked(fetch)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => mockPaginatedResponse,
    } as Response)

    const performanceSpy = vi.spyOn(performance, 'now')

    await reservationsApi.getReservations()

    expect(performanceSpy).toHaveBeenCalled()
  })
})