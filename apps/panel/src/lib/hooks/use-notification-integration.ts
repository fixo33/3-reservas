import { useRouter } from 'next/navigation'
import {
  useUnreadNotifications,
  useMarkNotificationAsRead,
  useMarkAllNotificationsAsRead,
  useCreateUrgentPaymentReviewNotification,
  useCreatePaymentDeadlineNotification,
  useCreateSuspiciousActivityNotification
} from '@/lib/api/notifications'
import type { AdminNotification } from '@/types/reservations'

export function useNotificationIntegration() {
  const router = useRouter()
  const { data: notifications = [], isLoading } = useUnreadNotifications()
  const markAsReadMutation = useMarkNotificationAsRead()
  const markAllAsReadMutation = useMarkAllNotificationsAsRead()
  const createUrgentReviewMutation = useCreateUrgentPaymentReviewNotification()
  const createDeadlineMutation = useCreatePaymentDeadlineNotification()
  const createSuspiciousMutation = useCreateSuspiciousActivityNotification()

  const handleMarkAsRead = async (notificationId: string) => {
    try {
      await markAsReadMutation.mutateAsync(notificationId)
    } catch (error) {
      console.error('Failed to mark notification as read:', error)
    }
  }

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsReadMutation.mutateAsync()
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error)
    }
  }

  const handleNavigateToEntity = (notification: AdminNotification) => {
    // Mark as read when navigating
    handleMarkAsRead(notification.id)

    // Navigate based on entity type
    switch (notification.related_entity_type) {
      case 'reservation':
        router.push(`/reservations/${notification.related_entity_id}`)
        break
      case 'payment':
      case 'payment_proof':
        // For payment proofs, navigate to payment review queue
        if (notification.type === 'urgent_payment_review') {
          router.push('/payments/review')
        } else {
          // Try to navigate to the reservation if we have metadata
          const metadata = notification.metadata as any
          if (metadata?.reservation_id) {
            router.push(`/reservations/${metadata.reservation_id}`)
          } else {
            router.push('/payments/review')
          }
        }
        break
      default:
        // Fallback to dashboard
        router.push('/dashboard')
    }
  }

  const createUrgentPaymentReview = async (
    paymentProofId: string,
    reservationId: string,
    customerName?: string,
    amount?: number,
    currency?: string
  ) => {
    const message = `Comprobante de pago requiere revisión urgente para ${
      customerName || 'cliente'
    }${amount ? ` por ${(amount / 100).toLocaleString('es-ES', {
      style: 'currency',
      currency: currency || 'EUR'
    })}` : ''}`

    try {
      await createUrgentReviewMutation.mutateAsync({
        paymentProofId,
        reservationId,
        message
      })
    } catch (error) {
      console.error('Failed to create urgent payment review notification:', error)
    }
  }

  const createPaymentDeadline = async (
    reservationId: string,
    deadline: string
  ) => {
    try {
      await createDeadlineMutation.mutateAsync({
        reservationId,
        deadline
      })
    } catch (error) {
      console.error('Failed to create payment deadline notification:', error)
    }
  }

  const createSuspiciousActivity = async (
    entityType: 'reservation' | 'payment' | 'payment_proof',
    entityId: string,
    details: string
  ) => {
    try {
      await createSuspiciousMutation.mutateAsync({
        entityType,
        entityId,
        details
      })
    } catch (error) {
      console.error('Failed to create suspicious activity notification:', error)
    }
  }

  // Helper to detect if a payment proof should trigger urgent notification
  const shouldTriggerUrgentNotification = (
    proofCreatedAt: string,
    reservationActivityDate: string,
    amount: number
  ) => {
    const proofAge = Date.now() - new Date(proofCreatedAt).getTime()
    const activityDate = new Date(reservationActivityDate).getTime()
    const timeToActivity = activityDate - Date.now()

    // Trigger urgent notification if:
    // 1. Proof is older than 2 hours
    // 2. Activity is within 24 hours
    // 3. Amount is significant (>= 500 EUR)
    const TWO_HOURS = 2 * 60 * 60 * 1000
    const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000
    const SIGNIFICANT_AMOUNT = 50000 // 500 EUR in cents

    return (
      proofAge > TWO_HOURS &&
      timeToActivity < TWENTY_FOUR_HOURS &&
      amount >= SIGNIFICANT_AMOUNT
    )
  }

  return {
    notifications,
    isLoading,
    handleMarkAsRead,
    handleMarkAllAsRead,
    handleNavigateToEntity,
    createUrgentPaymentReview,
    createPaymentDeadline,
    createSuspiciousActivity,
    shouldTriggerUrgentNotification,
    // Computed properties
    unreadCount: notifications.filter(n => !n.read).length,
    hasUrgentNotifications: notifications.some(n =>
      !n.read && (n.priority === 'critical' || n.priority === 'high')
    ),
    urgentNotifications: notifications.filter(n =>
      !n.read && (n.priority === 'critical' || n.priority === 'high')
    ),
  }
}