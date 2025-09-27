'use client'

import * as React from 'react'
import {
  Calendar,
  CreditCard,
  User,
  MapPin,
  Clock,
  MessageSquare,
  FileImage,
  CheckCircle,
  XCircle,
  AlertCircle,
  ExternalLink,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Button } from '@/components/ui/button'

// Mock data types - will be replaced with actual types from shared-types
interface ReservationDetail {
  id: string
  customer_name?: string
  customer_phone_hash: string
  status: 'pending' | 'awaiting_payment' | 'confirmed' | 'cancelled'
  amount: number
  activity_date: string
  activity_name: string
  activity_location?: string
  created_at: string
  updated_at: string
  payment_status?: 'pending' | 'paid' | 'failed'
  payment_proofs?: PaymentProof[]
  conversations?: ConversationSummary[]
  notes?: string
}

interface PaymentProof {
  id: string
  image_url: string
  uploaded_at: string
  status: 'pending' | 'approved' | 'rejected'
  admin_notes?: string
}

interface ConversationSummary {
  id: string
  message_count: number
  last_message_at: string
  last_message_preview: string
  status: 'active' | 'closed'
}

interface StatusTransition {
  id: string
  from_status: string
  to_status: string
  timestamp: string
  notes?: string
  automated: boolean
}

// Mock data for development
const mockReservation: ReservationDetail = {
  id: '1',
  customer_name: 'Juan Pérez',
  customer_phone_hash: 'hash123',
  status: 'confirmed',
  amount: 150,
  activity_date: '2025-01-15',
  activity_name: 'Tour de Buceo Nocturno',
  activity_location: 'Playa del Carmen, Quintana Roo',
  created_at: '2025-01-10T10:00:00Z',
  updated_at: '2025-01-12T15:30:00Z',
  payment_status: 'paid',
  payment_proofs: [
    {
      id: '1',
      image_url: '/mock-payment-proof.jpg',
      uploaded_at: '2025-01-11T14:00:00Z',
      status: 'approved',
      admin_notes: 'Pago verificado correctamente',
    },
  ],
  conversations: [
    {
      id: '1',
      message_count: 12,
      last_message_at: '2025-01-12T15:30:00Z',
      last_message_preview: 'Gracias por confirmar la reserva',
      status: 'closed',
    },
  ],
  notes: 'Cliente solicitó equipo de buceo talla L',
}

const mockStatusHistory: StatusTransition[] = [
  {
    id: '1',
    from_status: 'pending',
    to_status: 'awaiting_payment',
    timestamp: '2025-01-10T12:00:00Z',
    notes: 'Cliente confirmó disponibilidad',
    automated: false,
  },
  {
    id: '2',
    from_status: 'awaiting_payment',
    to_status: 'confirmed',
    timestamp: '2025-01-12T15:30:00Z',
    notes: 'Pago verificado y aprobado',
    automated: true,
  },
]

const statusConfig = {
  pending: { label: 'Pendiente', variant: 'secondary' as const, icon: AlertCircle },
  awaiting_payment: { label: 'Esperando Pago', variant: 'default' as const, icon: Clock },
  confirmed: { label: 'Confirmado', variant: 'default' as const, icon: CheckCircle },
  cancelled: { label: 'Cancelado', variant: 'destructive' as const, icon: XCircle },
}

const paymentStatusConfig = {
  pending: { label: 'Pendiente', variant: 'secondary' as const, icon: Clock },
  paid: { label: 'Pagado', variant: 'default' as const, icon: CheckCircle },
  failed: { label: 'Fallido', variant: 'destructive' as const, icon: XCircle },
}

interface ReservationDetailProps {
  reservationId: string
  onEdit?: () => void
  onUpdateStatus?: (newStatus: string) => void
}

export function ReservationDetail({
  onEdit,
  onUpdateStatus,
}: ReservationDetailProps) {
  const reservation = mockReservation
  const statusHistory = mockStatusHistory

  const statusInfo = statusConfig[reservation.status]
  const paymentInfo = reservation.payment_status
    ? paymentStatusConfig[reservation.payment_status]
    : null

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">
              Reserva #{reservation.id}
            </h1>
            <Badge variant={statusInfo.variant} className="flex items-center gap-1">
              <statusInfo.icon className="h-3 w-3" />
              {statusInfo.label}
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1">
            Creada el {new Date(reservation.created_at).toLocaleDateString('es-ES', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>
        <div className="flex gap-2">
          {onEdit && (
            <Button variant="outline" onClick={onEdit}>
              Editar
            </Button>
          )}
          {onUpdateStatus && (
            <Button onClick={() => onUpdateStatus('confirmed')}>
              Actualizar Estado
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Customer Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Información del Cliente
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Nombre</p>
              <p className="font-medium">{reservation.customer_name || 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Teléfono (Hash)</p>
              <p className="font-mono text-sm">{reservation.customer_phone_hash}</p>
            </div>
            <Separator />
            <Button variant="outline" size="sm" className="w-full">
              <MessageSquare className="mr-2 h-4 w-4" />
              Ver Conversaciones
            </Button>
          </CardContent>
        </Card>

        {/* Activity Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Información de la Actividad
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Actividad</p>
              <p className="font-medium">{reservation.activity_name}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Fecha</p>
              <p className="font-medium">
                {new Date(reservation.activity_date).toLocaleDateString('es-ES', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </p>
            </div>
            {reservation.activity_location && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">Ubicación</p>
                <p className="font-medium flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {reservation.activity_location}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Payment Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Información de Pago
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Monto Total</p>
              <p className="text-2xl font-bold">€{reservation.amount}</p>
            </div>
            {paymentInfo && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">Estado del Pago</p>
                <Badge variant={paymentInfo.variant} className="flex items-center gap-1 w-fit">
                  <paymentInfo.icon className="h-3 w-3" />
                  {paymentInfo.label}
                </Badge>
              </div>
            )}
            {reservation.payment_proofs && reservation.payment_proofs.length > 0 && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-2">
                  Comprobantes de Pago
                </p>
                <div className="space-y-2">
                  {reservation.payment_proofs.map((proof) => (
                    <div key={proof.id} className="flex items-center justify-between p-2 border rounded">
                      <div className="flex items-center gap-2">
                        <FileImage className="h-4 w-4" />
                        <span className="text-sm">
                          {new Date(proof.uploaded_at).toLocaleDateString('es-ES')}
                        </span>
                      </div>
                      <Button variant="ghost" size="sm">
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Status Timeline */}
      <Card>
        <CardHeader>
          <CardTitle>Historial de Estados</CardTitle>
          <CardDescription>
            Cronología de cambios de estado de la reserva
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {statusHistory.map((transition, index) => {
              const isLast = index === statusHistory.length - 1
              return (
                <div key={transition.id} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className="rounded-full bg-primary/10 p-2">
                      <CheckCircle className="h-4 w-4 text-primary" />
                    </div>
                    {!isLast && <div className="w-px h-8 bg-border mt-2" />}
                  </div>
                  <div className="flex-1 pb-4">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">
                        {statusConfig[transition.from_status as keyof typeof statusConfig]?.label} →{' '}
                        {statusConfig[transition.to_status as keyof typeof statusConfig]?.label}
                      </p>
                      <Badge variant="outline" className="text-xs">
                        {transition.automated ? 'Automático' : 'Manual'}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {new Date(transition.timestamp).toLocaleString('es-ES')}
                    </p>
                    {transition.notes && (
                      <p className="text-sm mt-2 p-2 bg-muted rounded">
                        {transition.notes}
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Conversations Summary */}
      {reservation.conversations && reservation.conversations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Conversaciones
            </CardTitle>
            <CardDescription>
              Resumen de conversaciones con el cliente
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {reservation.conversations.map((conversation) => (
                <div key={conversation.id} className="flex items-center justify-between p-3 border rounded">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">Conversación #{conversation.id}</p>
                      <Badge variant={conversation.status === 'active' ? 'default' : 'secondary'}>
                        {conversation.status === 'active' ? 'Activa' : 'Cerrada'}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {conversation.message_count} mensajes •{' '}
                      Último mensaje: {new Date(conversation.last_message_at).toLocaleDateString('es-ES')}
                    </p>
                    <p className="text-sm mt-1 text-muted-foreground italic">
                      &ldquo;{conversation.last_message_preview}&rdquo;
                    </p>
                  </div>
                  <Button variant="outline" size="sm">
                    Ver Detalles
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Notes */}
      {reservation.notes && (
        <Card>
          <CardHeader>
            <CardTitle>Notas Adicionales</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm p-3 bg-muted rounded">{reservation.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}