import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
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

// API client with correlation ID support
class ReservationsApiClient {
  private generateCorrelationId(): string {
    return `panel-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const correlationId = this.generateCorrelationId()

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        'X-Correlation-ID': correlationId,
        ...options.headers,
      },
      ...options,
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Network error' }))
      throw new Error(error.message || `HTTP ${response.status}`)
    }

    return response.json()
  }

  async getReservations(
    filters: ReservationFilters = {},
    pagination: PaginationParams = {},
    sort: SortParams = { field: 'created_at', direction: 'desc' }
  ): Promise<PaginatedResponse<Reservation>> {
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
  }

  async getReservation(id: string): Promise<Reservation> {
    return this.request<Reservation>(`/reservations/${id}`)
  }

  async getDetailedReservation(id: string): Promise<DetailedReservation> {
    return this.request<DetailedReservation>(`/reservations/${id}/details`)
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

// React Query hooks
export function useReservations(
  filters: ReservationFilters = {},
  pagination: PaginationParams = { page: 1, limit: 20 },
  sort: SortParams = { field: 'created_at', direction: 'desc' }
) {
  return useQuery({
    queryKey: reservationsKeys.list(filters, pagination, sort),
    queryFn: () => reservationsApi.getReservations(filters, pagination, sort),
    placeholderData: (previousData) => previousData,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes (renamed from cacheTime in v5)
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

// Optimistic update hook for immediate UI feedback
export function useOptimisticReservationUpdate() {
  const queryClient = useQueryClient()

  const updateReservationOptimistically = (
    id: string,
    updates: Partial<Reservation>
  ) => {
    // Cancel outgoing refetches
    queryClient.cancelQueries({ queryKey: reservationsKeys.detail(id) })

    // Snapshot previous value
    const previousReservation = queryClient.getQueryData<Reservation>(
      reservationsKeys.detail(id)
    )

    // Optimistically update
    if (previousReservation) {
      queryClient.setQueryData<Reservation>(
        reservationsKeys.detail(id),
        { ...previousReservation, ...updates }
      )
    }

    // Return rollback function
    return () => {
      queryClient.setQueryData(reservationsKeys.detail(id), previousReservation)
    }
  }

  return { updateReservationOptimistically }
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