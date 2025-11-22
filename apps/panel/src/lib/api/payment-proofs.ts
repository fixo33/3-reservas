import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PerformanceMonitor } from '@/lib/performance/monitor'
import { getAuthHeaders } from './auth-client'
import type {
  PaymentProof,
  PaymentProofWithReservation,
  PaginatedResponse,
} from '@/types/reservations'

// Base API configuration
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

// Enhanced error types for better error handling
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public correlationId?: string,
    public code?: string,
    public details?: unknown
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export class NetworkError extends Error {
  constructor(message: string, public correlationId?: string) {
    super(message)
    this.name = 'NetworkError'
  }
}

// Payment proof statistics types
export interface PaymentProofStatistics {
  total: number
  pending: number
  verified: number
  rejected: number
  manualReview: number
  totalAmount: number
  pendingAmount: number
  verifiedAmount: number
  pendingProofsCount: number
}

// API client for payment proofs
class PaymentProofsApiClient {
  private performanceMonitor = PerformanceMonitor.getInstance()

  private generateCorrelationId(): string {
    return `panel-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  private async retryRequest<T>(
    fn: () => Promise<T>,
    maxRetries: number = 3,
    correlationId: string
  ): Promise<T> {
    let lastError: Error

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn()
      } catch (error) {
        lastError = error as Error

        // Don't retry on auth errors or client errors (4xx)
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
          throw error
        }

        // Don't retry on the last attempt
        if (attempt === maxRetries) {
          throw error
        }

        // Exponential backoff: 1s, 2s, 4s
        const delay = Math.pow(2, attempt) * 1000
        await new Promise(resolve => setTimeout(resolve, delay))
      }
    }

    throw lastError!
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    maxRetries: number = 3
  ): Promise<T> {
    const correlationId = this.generateCorrelationId()

    const makeRequest = async (): Promise<T> => {
      try {
        const authHeaders = await getAuthHeaders()

        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
          headers: {
            'Content-Type': 'application/json',
            'X-Correlation-ID': correlationId,
            ...authHeaders,
            ...options.headers,
          },
          ...options,
        })

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({
            message: 'Network error',
            code: 'NETWORK_ERROR'
          }))

          throw new ApiError(
            errorData.message || `HTTP ${response.status}`,
            response.status,
            correlationId,
            errorData.code,
            errorData.details
          )
        }

        return response.json()
      } catch (error) {
        if (error instanceof ApiError) {
          throw error
        }

        // Network or other errors
        throw new NetworkError(
          error instanceof Error ? error.message : 'Unknown error',
          correlationId
        )
      }
    }

    return this.retryRequest(makeRequest, maxRetries, correlationId)
  }

  async getPaymentProofs(
    limit: number = 100,
    reservationId?: string,
    verificationStatus?: string
  ): Promise<PaginatedResponse<PaymentProofWithReservation>> {
    return this.performanceMonitor.measureApiCall('payment_proofs_list', async () => {
      const params = new URLSearchParams()
      params.append('limit', limit.toString())
      params.append('page', '1')

      if (reservationId) {
        params.append('reservationId', reservationId)
      }

      if (verificationStatus) {
        params.append('verificationStatus', verificationStatus)
      }

      return this.request<PaginatedResponse<PaymentProofWithReservation>>(
        `/payment-proofs?${params.toString()}`
      )
    })
  }

  async getPaymentProofStatistics(): Promise<PaymentProofStatistics> {
    return this.performanceMonitor.measureApiCall('payment_proof_statistics', async () => {
      return this.request<PaymentProofStatistics>('/payment-proofs/statistics')
    })
  }

  async getRecentPaymentProofs(limit: number = 20): Promise<PaymentProofWithReservation[]> {
    return this.performanceMonitor.measureApiCall('recent_payment_proofs', async () => {
      const response = await this.request<{ success: boolean; data: PaymentProofWithReservation[] }>(
        `/payment-proofs/recent?limit=${limit}`
      )
      return response.data
    })
  }

  async getPaymentProof(id: string): Promise<PaymentProofWithReservation> {
    return this.performanceMonitor.measureApiCall('payment_proof_detail', async () => {
      const response = await this.request<{ success: boolean; data: PaymentProofWithReservation }>(
        `/payment-proofs/${id}`
      )
      return response.data
    })
  }

  async updatePaymentProof(
    id: string,
    updates: Partial<{
      verification_status: 'verified' | 'rejected' | 'manual_review'
      verification_reason: string
      verified_by: string
    }>
  ): Promise<PaymentProofWithReservation> {
    return this.performanceMonitor.measureApiCall('update_payment_proof', async () => {
      const response = await this.request<{ success: boolean; data: PaymentProofWithReservation }>(
        `/payment-proofs/${id}`,
        {
          method: 'PATCH',
          body: JSON.stringify(updates),
        }
      )
      return response.data
    })
  }
}

// Singleton instance
const paymentProofsApiClient = new PaymentProofsApiClient()

// React Query hooks

/**
 * Hook to fetch payment proof statistics
 */
export function usePaymentProofStatistics() {
  return useQuery({
    queryKey: ['payment-proof-statistics'],
    queryFn: () => paymentProofsApiClient.getPaymentProofStatistics(),
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes (previously cacheTime)
    refetchInterval: 60 * 1000, // Refresh every 60 seconds
    retry: 2,
    refetchOnWindowFocus: true,
  })
}

/**
 * Hook to fetch recent payment proofs
 */
export function useRecentPaymentProofs(limit: number = 20) {
  return useQuery({
    queryKey: ['recent-payment-proofs', limit],
    queryFn: () => paymentProofsApiClient.getRecentPaymentProofs(limit),
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 60 * 1000, // Refresh every 60 seconds
    retry: 2,
    refetchOnWindowFocus: true,
  })
}

/**
 * Hook to fetch payment proofs list
 */
export function usePaymentProofsList(
  limit: number = 100,
  reservationId?: string,
  verificationStatus?: string
) {
  return useQuery({
    queryKey: ['payment-proofs-list', limit, reservationId, verificationStatus],
    queryFn: () =>
      paymentProofsApiClient.getPaymentProofs(limit, reservationId, verificationStatus),
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
    retry: 2,
  })
}

/**
 * Hook to fetch a single payment proof
 */
export function usePaymentProof(id: string) {
  return useQuery({
    queryKey: ['payment-proof', id],
    queryFn: () => paymentProofsApiClient.getPaymentProof(id),
    staleTime: 1 * 60 * 1000, // 1 minute
    gcTime: 5 * 60 * 1000,
    retry: 2,
  })
}

/**
 * Hook to update a payment proof
 */
export function useUpdatePaymentProof() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      updates,
    }: {
      id: string
      updates: Parameters<typeof paymentProofsApiClient.updatePaymentProof>[1]
    }) => paymentProofsApiClient.updatePaymentProof(id, updates),
    onSuccess: (data) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ['payment-proof-statistics'] })
      queryClient.invalidateQueries({ queryKey: ['recent-payment-proofs'] })
      queryClient.invalidateQueries({ queryKey: ['payment-proofs-list'] })
      queryClient.invalidateQueries({ queryKey: ['payment-proof', data.id] })
    },
  })
}

export { paymentProofsApiClient }
