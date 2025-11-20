import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getAuthHeaders } from './auth-client'
import type { AdminNotification } from '@/types/reservations'

// Base API configuration
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

// API client for notifications
class NotificationsApiClient {
  private generateCorrelationId(): string {
    return `panel-notifications-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const correlationId = this.generateCorrelationId()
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
      const error = await response.json().catch(() => ({ message: 'Network error' }))
      throw new Error(error.message || `HTTP ${response.status}`)
    }

    return response.json()
  }

  async getNotifications(
    unreadOnly: boolean = false,
    limit: number = 50
  ): Promise<AdminNotification[]> {
    const params = new URLSearchParams()
    if (unreadOnly) params.append('unread_only', 'true')
    params.append('limit', limit.toString())

    return this.request<AdminNotification[]>(`/admin/notifications?${params.toString()}`)
  }

  async markAsRead(notificationId: string): Promise<void> {
    return this.request(`/admin/notifications/${notificationId}/read`, {
      method: 'PUT',
      body: JSON.stringify({
        correlation_id: this.generateCorrelationId()
      }),
    })
  }

  async markAllAsRead(): Promise<void> {
    return this.request('/admin/notifications/mark-all-read', {
      method: 'PUT',
      body: JSON.stringify({
        correlation_id: this.generateCorrelationId()
      }),
    })
  }

  async createUrgentPaymentReviewNotification(
    paymentProofId: string,
    reservationId: string,
    message: string
  ): Promise<AdminNotification> {
    return this.request<AdminNotification>('/admin/notifications', {
      method: 'POST',
      body: JSON.stringify({
        type: 'urgent_payment_review',
        title: 'Revisión Urgente de Pago Requerida',
        message,
        priority: 'high',
        related_entity_type: 'payment_proof',
        related_entity_id: paymentProofId,
        metadata: {
          reservation_id: reservationId
        },
        correlation_id: this.generateCorrelationId()
      }),
    })
  }

  async createPaymentDeadlineNotification(
    reservationId: string,
    deadline: string
  ): Promise<AdminNotification> {
    return this.request<AdminNotification>('/admin/notifications', {
      method: 'POST',
      body: JSON.stringify({
        type: 'payment_deadline',
        title: 'Vencimiento de Pago Próximo',
        message: `La reserva ${reservationId.slice(-8)} vence el ${new Date(deadline).toLocaleDateString('es-ES')}`,
        priority: 'medium',
        related_entity_type: 'reservation',
        related_entity_id: reservationId,
        metadata: {
          deadline
        },
        correlation_id: this.generateCorrelationId()
      }),
    })
  }

  async createSuspiciousActivityNotification(
    entityType: 'reservation' | 'payment' | 'payment_proof',
    entityId: string,
    details: string
  ): Promise<AdminNotification> {
    return this.request<AdminNotification>('/admin/notifications', {
      method: 'POST',
      body: JSON.stringify({
        type: 'suspicious_activity',
        title: 'Actividad Sospechosa Detectada',
        message: details,
        priority: 'critical',
        related_entity_type: entityType,
        related_entity_id: entityId,
        correlation_id: this.generateCorrelationId()
      }),
    })
  }
}

export const notificationsApi = new NotificationsApiClient()

// Query keys factory
export const notificationKeys = {
  all: ['notifications'] as const,
  lists: () => [...notificationKeys.all, 'list'] as const,
  list: (unreadOnly: boolean, limit: number) =>
    [...notificationKeys.lists(), { unreadOnly, limit }] as const,
}

// React Query hooks
export function useNotifications(unreadOnly: boolean = false, limit: number = 50) {
  return useQuery({
    queryKey: notificationKeys.list(unreadOnly, limit),
    queryFn: () => notificationsApi.getNotifications(unreadOnly, limit),
    staleTime: 30 * 1000, // 30 seconds
    refetchInterval: 60 * 1000, // Refresh every minute for new notifications
  })
}

export function useUnreadNotifications() {
  return useNotifications(true, 20)
}

export function useMarkNotificationAsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (notificationId: string) =>
      notificationsApi.markAsRead(notificationId),
    onSuccess: () => {
      // Invalidate all notification queries to reflect the read status
      queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}

export function useMarkAllNotificationsAsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => notificationsApi.markAllAsRead(),
    onSuccess: () => {
      // Invalidate all notification queries
      queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}

export function useCreateUrgentPaymentReviewNotification() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      paymentProofId,
      reservationId,
      message
    }: {
      paymentProofId: string
      reservationId: string
      message: string
    }) =>
      notificationsApi.createUrgentPaymentReviewNotification(
        paymentProofId,
        reservationId,
        message
      ),
    onSuccess: () => {
      // Invalidate notification queries to show the new notification
      queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}

export function useCreatePaymentDeadlineNotification() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      reservationId,
      deadline
    }: {
      reservationId: string
      deadline: string
    }) =>
      notificationsApi.createPaymentDeadlineNotification(reservationId, deadline),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}

export function useCreateSuspiciousActivityNotification() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      entityType,
      entityId,
      details
    }: {
      entityType: 'reservation' | 'payment' | 'payment_proof'
      entityId: string
      details: string
    }) =>
      notificationsApi.createSuspiciousActivityNotification(
        entityType,
        entityId,
        details
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    },
  })
}