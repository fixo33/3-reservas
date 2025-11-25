import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PerformanceMonitor } from '@/lib/performance/monitor'
import { getAuthHeaders } from './auth-client'
import type {
  PaymentProof,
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

// Payment statistics types
export interface PaymentStatistics {
  total: number
  pending: number
  paid: number
  failed: number
  refunded: number
  totalAmount: number
  pendingAmount: number
  paidAmount: number
  pendingProofsCount: number
}

// API client for payments
class PaymentsApiClient {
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

  async getPayments(limit: number = 100): Promise<PaginatedResponse<PaymentProof>> {
    return this.performanceMonitor.measureApiCall('payments_list', async () => {
      const params = new URLSearchParams()
      params.append('limit', limit.toString())
      params.append('sort_field', 'created_at')
      params.append('sort_direction', 'desc')

      return this.request<PaginatedResponse<PaymentProof>>(`/payments?${params.toString()}`)
    })
  }

  async getPaymentStatistics(): Promise<PaymentStatistics> {
    return this.performanceMonitor.measureApiCall('payment_statistics', async () => {
      // Get all payments and calculate statistics client-side
      const response = await this.getPayments(500)
      const payments = response.data

      const stats: PaymentStatistics = {
        total: payments.length,
        pending: 0,
        paid: 0,
        failed: 0,
        refunded: 0,
        totalAmount: 0,
        pendingAmount: 0,
        paidAmount: 0,
        pendingProofsCount: 0,
      }

      payments.forEach(payment => {
        stats.totalAmount += payment.amount_detected || 0

        switch (payment.verification_status) {
          case 'pending':
            stats.pending++
            stats.pendingAmount += payment.amount_detected || 0
            break
          case 'verified':
            stats.paid++
            stats.paidAmount += payment.amount_detected || 0
            break
          case 'rejected':
            stats.failed++
            break
          // case 'refunded':
          //   stats.refunded++
          //   break
        }

        // Count pending proofs
        // if (payment) {
        //   stats.pendingProofsCount += payment.proofs.filter(
        //     (proof: any) => proof?.verification_status === 'pending'
        //   ).length
        // }
      })

      return stats
    })
  }

  async getRecentPayments(limit: number = 20): Promise<PaymentProof[]> {
    return this.performanceMonitor.measureApiCall('recent_payments', async () => {
      const response = await this.getPayments(limit)
      return response.data
    })
  }
}

// Singleton instance
const paymentsApiClient = new PaymentsApiClient()

// React Query hooks

/**
 * Hook to fetch payment statistics
 */
export function usePaymentStatistics() {
  return useQuery({
    queryKey: ['payment-statistics'],
    queryFn: () => paymentsApiClient.getPaymentStatistics(),
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes (previously cacheTime)
    refetchInterval: 60 * 1000, // Refresh every 60 seconds
    retry: 2,
    refetchOnWindowFocus: true,
  })
}

/**
 * Hook to fetch recent payments
 */
export function useRecentPayments(limit: number = 20) {
  return useQuery({
    queryKey: ['recent-payments', limit],
    queryFn: () => paymentsApiClient.getRecentPayments(limit),
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 60 * 1000, // Refresh every 60 seconds
    retry: 2,
    refetchOnWindowFocus: true,
  })
}

export { paymentsApiClient }
