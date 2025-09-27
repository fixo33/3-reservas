import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query'
import { PerformanceMonitor } from '@/lib/performance/monitor'
import type {
  Reservation,
  DetailedReservation,
  PaginatedResponse,
  ReservationFilters,
  SortParams,
  PaginationParams,
  UpdateReservationDto,
  ReservationStateTransition,
  Conversation,
  Message,
  PaymentProofWithReservation,
  PaymentProofFilters,
  BulkPaymentProofUpdate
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

// API client with enhanced error handling, retry logic, and auth integration
class ReservationsApiClient {
  private performanceMonitor = PerformanceMonitor.getInstance()
  private generateCorrelationId(): string {
    return `panel-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  private async getAuthHeaders(): Promise<Record<string, string>> {
    // This would integrate with your auth system
    const token = typeof window !== 'undefined'
      ? localStorage.getItem('supabase.auth.token')
      : null

    return token ? { Authorization: `Bearer ${token}` } : {}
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
        const authHeaders = await this.getAuthHeaders()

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

  async getReservations(
    filters: ReservationFilters = {},
    pagination: PaginationParams = {},
    sort: SortParams = { field: 'created_at', direction: 'desc' }
  ): Promise<PaginatedResponse<Reservation>> {
    return this.performanceMonitor.measureApiCall('reservations_list', async () => {
    const params = new URLSearchParams()

    // Add pagination params
    if (pagination.page) params.append('page', pagination.page.toString())
    if (pagination.limit) params.append('limit', pagination.limit.toString())
    if (pagination.cursor) params.append('cursor', pagination.cursor)

    // Add filter params
    if (filters.status?.length) {
      filters.status.forEach(status => params.append('status', status))
    }
    if (filters.provider_id) params.append('provider_id', filters.provider_id)
    if (filters.customer_search) params.append('customer_search', filters.customer_search)
    if (filters.date_from) params.append('date_from', filters.date_from)
    if (filters.date_to) params.append('date_to', filters.date_to)
    if (filters.payment_status?.length) {
      filters.payment_status.forEach(status => params.append('payment_status', status))
    }

    // Add sort params
    params.append('sort_field', sort.field)
    params.append('sort_direction', sort.direction)

      return this.request<PaginatedResponse<Reservation>>(`/reservations?${params.toString()}`)
    })
  }

  async getReservation(id: string): Promise<Reservation> {
    return this.performanceMonitor.measureApiCall('reservation_detail', async () => {
      return this.request<Reservation>(`/reservations/${id}`)
    })
  }

  async getDetailedReservation(id: string): Promise<DetailedReservation> {
    return this.performanceMonitor.measureApiCall('reservation_detailed', async () => {
      return this.request<DetailedReservation>(`/reservations/${id}/details`)
    })
  }

  async updateReservationStatus(
    id: string,
    status: NonNullable<UpdateReservationDto['status']>,
    reason?: string
  ): Promise<Reservation> {
    return this.request<Reservation>(`/reservations/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        status,
        correlation_id: this.generateCorrelationId(),
        reason
      }),
    })
  }

  async getReservationStateTransitions(id: string): Promise<ReservationStateTransition[]> {
    return this.request<ReservationStateTransition[]>(`/reservations/${id}/transitions`)
  }

  async getReservationConversations(id: string): Promise<Conversation[]> {
    return this.request<Conversation[]>(`/reservations/${id}/conversations`)
  }

  async getConversationMessages(conversationId: string): Promise<Message[]> {
    return this.request<Message[]>(`/conversations/${conversationId}/messages`)
  }

  async updatePaymentProofStatus(
    proofId: string,
    status: 'verified' | 'rejected',
    reason?: string
  ): Promise<void> {
    return this.request(`/payment-proofs/${proofId}`, {
      method: 'PUT',
      body: JSON.stringify({
        verification_status: status,
        verification_reason: reason,
        verified_by: 'admin', // This should come from auth context
        correlation_id: this.generateCorrelationId()
      }),
    })
  }

  async getPendingPaymentProofs(
    filters: {
      provider_id?: string
      created_after?: string
      created_before?: string
      amount_min?: number
      amount_max?: number
    } = {},
    pagination: PaginationParams = { page: 1, limit: 20 }
  ): Promise<PaginatedResponse<PaymentProofWithReservation>> {
    const params = new URLSearchParams()

    // Add pagination params
    if (pagination.page) params.append('page', pagination.page.toString())
    if (pagination.limit) params.append('limit', pagination.limit.toString())

    // Add filter params
    if (filters.provider_id) params.append('provider_id', filters.provider_id)
    if (filters.created_after) params.append('created_after', filters.created_after)
    if (filters.created_before) params.append('created_before', filters.created_before)
    if (filters.amount_min) params.append('amount_min', filters.amount_min.toString())
    if (filters.amount_max) params.append('amount_max', filters.amount_max.toString())

    // Only get pending proofs
    params.append('status', 'pending')

    return this.request<PaginatedResponse<PaymentProofWithReservation>>(`/payment-proofs?${params.toString()}`)
  }

  async bulkUpdatePaymentProofs(
    updates: Array<{
      proofId: string
      status: 'verified' | 'rejected'
      reason?: string
    }>
  ): Promise<void> {
    return this.request('/payment-proofs/bulk-update', {
      method: 'PUT',
      body: JSON.stringify({
        updates,
        verified_by: 'admin',
        correlation_id: this.generateCorrelationId()
      }),
    })
  }

  async getPaymentProofImage(proofId: string): Promise<string> {
    // This would return a signed URL or base64 image
    return this.request<string>(`/payment-proofs/${proofId}/image`)
  }
}

export const reservationsApi = new ReservationsApiClient()

// Query keys factory
export const reservationsKeys = {
  all: ['reservations'] as const,
  lists: () => [...reservationsKeys.all, 'list'] as const,
  list: (filters: ReservationFilters, pagination: PaginationParams, sort: SortParams) =>
    [...reservationsKeys.lists(), { filters, pagination, sort }] as const,
  details: () => [...reservationsKeys.all, 'detail'] as const,
  detail: (id: string) => [...reservationsKeys.details(), id] as const,
  detailedDetail: (id: string) => [...reservationsKeys.details(), id, 'detailed'] as const,
  transitions: (id: string) => [...reservationsKeys.detail(id), 'transitions'] as const,
  conversations: (id: string) => [...reservationsKeys.detail(id), 'conversations'] as const,
  conversationMessages: (conversationId: string) => ['conversations', conversationId, 'messages'] as const,
}

// Payment proof query keys
export const paymentProofKeys = {
  all: ['paymentProofs'] as const,
  lists: () => [...paymentProofKeys.all, 'list'] as const,
  pendingQueue: (filters: PaymentProofFilters, pagination: PaginationParams) =>
    [...paymentProofKeys.lists(), 'pending', { filters, pagination }] as const,
  image: (proofId: string) => [...paymentProofKeys.all, 'image', proofId] as const,
}

// Enhanced real-time synchronization hooks
export function useReservations(
  filters: ReservationFilters = {},
  pagination: PaginationParams = { page: 1, limit: 20 },
  sort: SortParams = { field: 'created_at', direction: 'desc' },
  options: {
    realTimeUpdates?: boolean
    backgroundRefetch?: boolean
    retryOnError?: boolean
  } = {}
) {
  const {
    realTimeUpdates = true,
    backgroundRefetch = true,
    retryOnError = true
  } = options

  return useQuery({
    queryKey: reservationsKeys.list(filters, pagination, sort),
    queryFn: () => reservationsApi.getReservations(filters, pagination, sort),
    placeholderData: (previousData) => previousData,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: realTimeUpdates ? 30 * 1000 : false, // Auto-refresh every 30s
    refetchIntervalInBackground: backgroundRefetch,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: retryOnError ? 3 : false,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  })
}

export function useReservation(id: string) {
  return useQuery({
    queryKey: reservationsKeys.detail(id),
    queryFn: () => reservationsApi.getReservation(id),
    enabled: !!id,
    staleTime: 10 * 1000, // 10 seconds
  })
}

export function useDetailedReservation(id: string) {
  return useQuery({
    queryKey: reservationsKeys.detailedDetail(id),
    queryFn: () => reservationsApi.getDetailedReservation(id),
    enabled: !!id,
    staleTime: 10 * 1000, // 10 seconds
    refetchInterval: 30 * 1000, // Refresh every 30 seconds for real-time updates
  })
}

export function useReservationStateTransitions(id: string) {
  return useQuery({
    queryKey: reservationsKeys.transitions(id),
    queryFn: () => reservationsApi.getReservationStateTransitions(id),
    enabled: !!id,
    refetchInterval: 30 * 1000, // Auto-refresh for real-time updates
  })
}

export function useReservationConversations(id: string) {
  return useQuery({
    queryKey: reservationsKeys.conversations(id),
    queryFn: () => reservationsApi.getReservationConversations(id),
    enabled: !!id,
    refetchInterval: 15 * 1000, // More frequent updates for conversations
  })
}

export function useConversationMessages(conversationId: string) {
  return useQuery({
    queryKey: reservationsKeys.conversationMessages(conversationId),
    queryFn: () => reservationsApi.getConversationMessages(conversationId),
    enabled: !!conversationId,
    refetchInterval: 5 * 1000, // Very frequent updates for messages
  })
}

export function useUpdateReservationStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      status,
      reason
    }: {
      id: string
      status: NonNullable<UpdateReservationDto['status']>
      reason?: string
    }) =>
      reservationsApi.updateReservationStatus(id, status, reason),
    onSuccess: (data, variables) => {
      // Invalidate and refetch reservation details
      queryClient.invalidateQueries({ queryKey: reservationsKeys.detail(variables.id) })
      // Invalidate reservation lists to reflect status change
      queryClient.invalidateQueries({ queryKey: reservationsKeys.lists() })
      // Invalidate transitions to show new transition
      queryClient.invalidateQueries({ queryKey: reservationsKeys.transitions(variables.id) })
    },
  })
}

// Enhanced optimistic updates with state synchronization
export function useOptimisticReservationUpdate() {
  const queryClient = useQueryClient()

  const updateReservationOptimistically = (
    id: string,
    updates: Partial<Reservation>,
    options: {
      updateLists?: boolean
      updateRelated?: boolean
    } = {}
  ) => {
    const { updateLists = true, updateRelated = true } = options

    // Cancel outgoing refetches for the reservation
    queryClient.cancelQueries({ queryKey: reservationsKeys.detail(id) })

    // Snapshot previous values
    const previousReservation = queryClient.getQueryData<Reservation>(
      reservationsKeys.detail(id)
    )

    const previousDetailedReservation = queryClient.getQueryData<DetailedReservation>(
      reservationsKeys.detailedDetail(id)
    )

    // Update reservation detail
    if (previousReservation) {
      queryClient.setQueryData<Reservation>(
        reservationsKeys.detail(id),
        { ...previousReservation, ...updates }
      )
    }

    // Update detailed reservation if it exists
    if (previousDetailedReservation) {
      queryClient.setQueryData<DetailedReservation>(
        reservationsKeys.detailedDetail(id),
        { ...previousDetailedReservation, ...updates }
      )
    }

    // Update lists if the reservation appears in them
    if (updateLists) {
      queryClient.setQueriesData(
        { queryKey: reservationsKeys.lists() },
        (oldData: any) => {
          if (!oldData?.data) return oldData

          return {
            ...oldData,
            data: oldData.data.map((reservation: Reservation) =>
              reservation.id === id ? { ...reservation, ...updates } : reservation
            )
          }
        }
      )
    }

    // Create rollback function
    const rollback = () => {
      queryClient.setQueryData(reservationsKeys.detail(id), previousReservation)
      if (previousDetailedReservation) {
        queryClient.setQueryData(reservationsKeys.detailedDetail(id), previousDetailedReservation)
      }
      if (updateLists) {
        queryClient.invalidateQueries({ queryKey: reservationsKeys.lists() })
      }
    }

    return rollback
  }

  const addOptimisticStateTransition = (
    reservationId: string,
    transition: Partial<ReservationStateTransition>
  ) => {
    const transitionKey = reservationsKeys.transitions(reservationId)
    queryClient.cancelQueries({ queryKey: transitionKey })

    const previousTransitions = queryClient.getQueryData<ReservationStateTransition[]>(transitionKey)

    if (previousTransitions) {
      const optimisticTransition: ReservationStateTransition = {
        id: `optimistic-${Date.now()}`,
        reservation_id: reservationId,
        from_status: 'pending',
        to_status: 'confirmed',
        actor_type: 'admin',
        actor_id: 'current-user',
        reason: '',
        metadata: {},
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...transition
      }

      queryClient.setQueryData<ReservationStateTransition[]>(
        transitionKey,
        [optimisticTransition, ...previousTransitions]
      )
    }

    return () => {
      queryClient.setQueryData(transitionKey, previousTransitions)
    }
  }

  return {
    updateReservationOptimistically,
    addOptimisticStateTransition
  }
}

// Enhanced mutation with optimistic updates and error recovery
export function useUpdateReservationStatusWithOptimism() {
  const queryClient = useQueryClient()
  const { updateReservationOptimistically, addOptimisticStateTransition } = useOptimisticReservationUpdate()

  return useMutation({
    mutationFn: async ({
      id,
      status,
      reason
    }: {
      id: string
      status: NonNullable<UpdateReservationDto['status']>
      reason?: string
    }) => {
      // Apply optimistic updates
      const rollbackReservation = updateReservationOptimistically(id, { status })
      const rollbackTransition = addOptimisticStateTransition(id, {
        to_status: status,
        reason: reason || `Status updated to ${status}`
      })

      try {
        const result = await reservationsApi.updateReservationStatus(id, status, reason)
        return { result, rollbackReservation, rollbackTransition }
      } catch (error) {
        // Rollback optimistic updates on error
        rollbackReservation()
        rollbackTransition()
        throw error
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate and refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: reservationsKeys.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: reservationsKeys.lists() })
      queryClient.invalidateQueries({ queryKey: reservationsKeys.transitions(variables.id) })
    },
    onError: (error, variables) => {
      // Additional error handling and user notification could go here
      console.error(`Failed to update reservation ${variables.id}:`, error)
    },
  })
}

export function useUpdatePaymentProofStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      proofId,
      status,
      reason
    }: {
      proofId: string
      status: 'verified' | 'rejected'
      reason?: string
    }) =>
      reservationsApi.updatePaymentProofStatus(proofId, status, reason),
    onSuccess: () => {
      // Invalidate all detailed reservations as proof status affects payment status
      queryClient.invalidateQueries({ queryKey: reservationsKeys.details() })
      // Invalidate payment proof queues
      queryClient.invalidateQueries({ queryKey: paymentProofKeys.lists() })
    },
  })
}

// Payment Review Queue hooks
export function usePendingPaymentProofs(
  filters: PaymentProofFilters = {},
  pagination: PaginationParams = { page: 1, limit: 20 }
) {
  return useQuery({
    queryKey: paymentProofKeys.pendingQueue(filters, pagination),
    queryFn: () => reservationsApi.getPendingPaymentProofs(filters, pagination),
    staleTime: 10 * 1000, // 10 seconds
    refetchInterval: 30 * 1000, // Auto-refresh every 30 seconds for new proofs
  })
}

export function usePaymentProofImage(proofId: string) {
  return useQuery({
    queryKey: paymentProofKeys.image(proofId),
    queryFn: () => reservationsApi.getPaymentProofImage(proofId),
    enabled: !!proofId,
    staleTime: 60 * 60 * 1000, // Images don't change often - 1 hour
  })
}

export function useBulkUpdatePaymentProofs() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (updates: BulkPaymentProofUpdate[]) =>
      reservationsApi.bulkUpdatePaymentProofs(updates),
    onSuccess: () => {
      // Invalidate all payment proof related queries
      queryClient.invalidateQueries({ queryKey: paymentProofKeys.all })
      queryClient.invalidateQueries({ queryKey: reservationsKeys.details() })
    },
  })
}

// Advanced real-time synchronization hooks
export function useReservationRealTimeSync(reservationId: string) {
  const queryClient = useQueryClient()

  const syncReservationData = () => {
    queryClient.invalidateQueries({ queryKey: reservationsKeys.detail(reservationId) })
    queryClient.invalidateQueries({ queryKey: reservationsKeys.detailedDetail(reservationId) })
    queryClient.invalidateQueries({ queryKey: reservationsKeys.transitions(reservationId) })
    queryClient.invalidateQueries({ queryKey: reservationsKeys.conversations(reservationId) })
  }

  const forceSyncWithOptimism = (updates: Partial<Reservation>) => {
    const { updateReservationOptimistically } = useOptimisticReservationUpdate()
    const rollback = updateReservationOptimistically(reservationId, updates)

    // Schedule a sync after optimistic update
    setTimeout(() => {
      syncReservationData()
    }, 100)

    return rollback
  }

  return {
    syncReservationData,
    forceSyncWithOptimism
  }
}

// Background sync manager for critical data
export function useBackgroundDataSync(options: {
  enabled?: boolean
  syncInterval?: number
  criticalDataOnly?: boolean
} = {}) {
  const {
    enabled = true,
    syncInterval = 60000, // 1 minute
    criticalDataOnly = false
  } = options

  const queryClient = useQueryClient()

  const syncCriticalData = () => {
    // Sync pending payment proofs (most critical)
    queryClient.invalidateQueries({
      queryKey: paymentProofKeys.lists(),
      exact: false
    })

    // Sync reservations with pending/payment statuses
    queryClient.invalidateQueries({
      queryKey: reservationsKeys.lists(),
      exact: false
    })

    if (!criticalDataOnly) {
      // Sync all detailed reservations
      queryClient.invalidateQueries({
        queryKey: reservationsKeys.details(),
        exact: false
      })
    }
  }

  const startBackgroundSync = () => {
    if (!enabled) return

    const interval = setInterval(syncCriticalData, syncInterval)
    return () => clearInterval(interval)
  }

  return {
    syncCriticalData,
    startBackgroundSync
  }
}

// Error boundary integration for API errors
export function useApiErrorHandler() {
  const handleApiError = (error: unknown) => {
    if (error instanceof ApiError) {
      // Handle API errors with proper user feedback
      switch (error.status) {
        case 401:
          // Redirect to login or refresh token
          console.error('Authentication required', error)
          break
        case 403:
          // Show permission denied message
          console.error('Permission denied', error)
          break
        case 404:
          // Handle not found gracefully
          console.error('Resource not found', error)
          break
        case 429:
          // Handle rate limiting
          console.error('Rate limit exceeded', error)
          break
        case 500:
        case 502:
        case 503:
          // Server errors - show retry option
          console.error('Server error', error)
          break
        default:
          console.error('API error', error)
      }
    } else if (error instanceof NetworkError) {
      // Handle network errors
      console.error('Network error', error)
    } else {
      // Unknown errors
      console.error('Unknown error', error)
    }
  }

  return { handleApiError }
}

// Performance monitoring for API requests
export function useApiPerformanceMonitor() {
  const trackApiCall = (endpoint: string, startTime: number, endTime: number, status: 'success' | 'error') => {
    const duration = endTime - startTime

    // Log performance metrics for monitoring
    console.log(`API Call: ${endpoint} - ${duration}ms - ${status}`)

    // Send to analytics service if available
    if (typeof window !== 'undefined' && (window as any).analytics) {
      (window as any).analytics.track('api_call', {
        endpoint,
        duration,
        status,
        timestamp: endTime
      })
    }
  }

  return { trackApiCall }
}