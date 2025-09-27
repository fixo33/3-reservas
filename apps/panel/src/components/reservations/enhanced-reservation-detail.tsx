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
  Loader2,
  RefreshCw,
  Eye,
  Download,
  Shield,
  Activity,
  Phone,
  Hash,
  Building2,
  Euro,
  Send,
  Check,
  X,
  Timer,
  Users,
  Zap,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import {
  useDetailedReservation,
  useReservationStateTransitions,
  useReservationConversations,
  useUpdateReservationStatus,
  useUpdatePaymentProofStatus
} from '@/lib/api/reservations'
import type { DetailedReservation, ReservationStateTransition, Message } from '@/types/reservations'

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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Textarea } from '@/components/ui/textarea'

// Enhanced status configurations
const statusConfig = {
  pending: {
    label: 'Pendiente',
    variant: 'secondary' as const,
    icon: Clock,
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-50'
  },
  awaiting_payment: {
    label: 'Esperando Pago',
    variant: 'default' as const,
    icon: CreditCard,
    color: 'text-blue-600',
    bgColor: 'bg-blue-50'
  },
  payment_submitted: {
    label: 'Pago Enviado',
    variant: 'default' as const,
    icon: Send,
    color: 'text-purple-600',
    bgColor: 'bg-purple-50'
  },
  payment_verifying: {
    label: 'Verificando Pago',
    variant: 'default' as const,
    icon: Timer,
    color: 'text-orange-600',
    bgColor: 'bg-orange-50'
  },
  confirmed: {
    label: 'Confirmado',
    variant: 'default' as const,
    icon: CheckCircle,
    color: 'text-green-600',
    bgColor: 'bg-green-50'
  },
  cancelled: {
    label: 'Cancelado',
    variant: 'destructive' as const,
    icon: XCircle,
    color: 'text-red-600',
    bgColor: 'bg-red-50'
  },
  expired: {
    label: 'Expirado',
    variant: 'destructive' as const,
    icon: AlertCircle,
    color: 'text-gray-600',
    bgColor: 'bg-gray-50'
  },
}

const paymentStatusConfig = {
  pending: { label: 'Pendiente', variant: 'secondary' as const, icon: Clock },
  paid: { label: 'Pagado', variant: 'default' as const, icon: CheckCircle },
  failed: { label: 'Fallido', variant: 'destructive' as const, icon: XCircle },
  refunded: { label: 'Reembolsado', variant: 'secondary' as const, icon: RefreshCw },
}

const verificationStatusConfig = {
  pending: { label: 'Pendiente', variant: 'secondary' as const, icon: Clock },
  verified: { label: 'Verificado', variant: 'default' as const, icon: Shield },
  rejected: { label: 'Rechazado', variant: 'destructive' as const, icon: XCircle },
}

interface EnhancedReservationDetailProps {
  reservationId: string
  onEdit?: () => void
}

const EnhancedReservationDetail = React.memo(function EnhancedReservationDetail({
  reservationId,
  onEdit,
}: EnhancedReservationDetailProps) {
  const router = useRouter()
  const [selectedConversation, setSelectedConversation] = React.useState<string | null>(null)
  const [paymentProofDialog, setPaymentProofDialog] = React.useState<string | null>(null)
  const [verificationReason, setVerificationReason] = React.useState('')

  // API hooks
  const {
    data: reservation,
    isLoading,
    isError,
    error,
    refetch
  } = useDetailedReservation(reservationId)

  const {
    data: stateTransitions,
    isLoading: isLoadingTransitions
  } = useReservationStateTransitions(reservationId)

  const {
    data: conversations,
    isLoading: isLoadingConversations
  } = useReservationConversations(reservationId)

  const updateStatusMutation = useUpdateReservationStatus()
  const updateProofMutation = useUpdatePaymentProofStatus()

  // Loading state
  if (isLoading) {
    return <ReservationDetailSkeleton />
  }

  // Error state
  if (isError || !reservation) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Error al cargar los detalles de la reserva: {error?.message || 'Error desconocido'}
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="ml-2"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Reintentar
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  const statusInfo = statusConfig[reservation.status as keyof typeof statusConfig]
  const paymentInfo = reservation.payment?.status
    ? paymentStatusConfig[reservation.payment.status as keyof typeof paymentStatusConfig]
    : null

  const handleStatusUpdate = async (newStatus: string) => {
    await updateStatusMutation.mutateAsync({
      id: reservationId,
      status: newStatus as any,
      reason: 'Updated from admin panel'
    })
  }

  const handleProofVerification = async (proofId: string, status: 'verified' | 'rejected') => {
    await updateProofMutation.mutateAsync({
      proofId,
      status,
      reason: verificationReason
    })
    setPaymentProofDialog(null)
    setVerificationReason('')
  }

  return (
    <div className="space-y-6">
      {/* Enhanced Header with Real-time Status */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">
              Reserva #{reservation.id.slice(-8)}
            </h1>
            <div className={`p-2 rounded-lg ${statusInfo.bgColor}`}>
              <Badge variant={statusInfo.variant} className="flex items-center gap-1">
                <statusInfo.icon className="h-3 w-3" />
                {statusInfo.label}
              </Badge>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              className="ml-2"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              Creada: {new Date(reservation.created_at).toLocaleDateString('es-ES', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              Actualizada: {new Date(reservation.updated_at).toLocaleString('es-ES')}
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          {onEdit && (
            <Button variant="outline" onClick={onEdit}>
              Editar
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button>
                Actualizar Estado
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>Cambiar Estado</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {Object.entries(statusConfig).map(([key, config]) => (
                <DropdownMenuItem
                  key={key}
                  onClick={() => handleStatusUpdate(key)}
                  disabled={key === reservation.status}
                >
                  <config.icon className="mr-2 h-4 w-4" />
                  {config.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Enhanced Customer Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Información del Cliente
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Nombre</p>
              <p className="font-medium">{reservation.customer?.name || 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Teléfono (Hash SHA-256)</p>
              <div className="flex items-center gap-2">
                <Hash className="h-4 w-4 text-muted-foreground" />
                <p className="font-mono text-xs break-all">{reservation.customer_id}</p>
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">E164 Format</p>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <p className="font-mono text-sm">{reservation.customer?.phone_e164 || 'N/A'}</p>
              </div>
            </div>
            <Separator />
            <div className="space-y-2">
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => router.push(`/customers/${reservation.customer_id}`)}
              >
                <User className="mr-2 h-4 w-4" />
                Ver Perfil Completo
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => setSelectedConversation(conversations?.[0]?.id || null)}
              >
                <MessageSquare className="mr-2 h-4 w-4" />
                Ver Conversaciones ({conversations?.length || 0})
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Enhanced Activity Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Información de la Actividad
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Proveedor</p>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <p className="font-medium">{reservation.provider_id}</p>
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Fecha de la Actividad</p>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <p className="font-medium">
                  {new Date(reservation.activity_date).toLocaleDateString('es-ES', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    weekday: 'long',
                  })}
                </p>
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">Moneda</p>
              <div className="flex items-center gap-2">
                <Euro className="h-4 w-4 text-muted-foreground" />
                <p className="font-medium">{reservation.currency}</p>
              </div>
            </div>
            {reservation.notes && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">Notas</p>
                <p className="text-sm p-2 bg-muted rounded">{reservation.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Enhanced Payment Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Información de Pago
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Monto Total</p>
              <p className="text-2xl font-bold">
                {(reservation.amount_cents / 100).toLocaleString('es-ES', {
                  style: 'currency',
                  currency: reservation.currency,
                })}
              </p>
            </div>
            {paymentInfo && reservation.payment && (
              <>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Estado del Pago</p>
                  <Badge variant={paymentInfo.variant} className="flex items-center gap-1 w-fit">
                    <paymentInfo.icon className="h-3 w-3" />
                    {paymentInfo.label}
                  </Badge>
                </div>
                {reservation.payment.external_reference && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Referencia Externa</p>
                    <p className="font-mono text-sm">{reservation.payment.external_reference}</p>
                  </div>
                )}
                {reservation.payment.payment_method && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Método de Pago</p>
                    <p className="text-sm">{reservation.payment.payment_method}</p>
                  </div>
                )}
              </>
            )}

            {/* Payment Proofs */}
            {reservation.payment?.proofs && reservation.payment.proofs.length > 0 && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-3">
                  Comprobantes de Pago ({reservation.payment.proofs.length})
                </p>
                <div className="space-y-2">
                  {reservation.payment.proofs.map((proof) => {
                    const verificationStatus = verificationStatusConfig[proof.verification_status as keyof typeof verificationStatusConfig]
                    return (
                      <div key={proof.id} className="border rounded-lg p-3">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <FileImage className="h-4 w-4" />
                            <span className="text-sm font-medium">
                              {new Date(proof.created_at).toLocaleDateString('es-ES')}
                            </span>
                          </div>
                          <Badge variant={verificationStatus.variant} className="text-xs">
                            <verificationStatus.icon className="h-3 w-3 mr-1" />
                            {verificationStatus.label}
                          </Badge>
                        </div>

                        {proof.verification_reason && (
                          <p className="text-xs text-muted-foreground mb-2">
                            {proof.verification_reason}
                          </p>
                        )}

                        <div className="flex gap-2">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button variant="outline" size="sm">
                                <Eye className="h-3 w-3 mr-1" />
                                Ver
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-2xl">
                              <DialogHeader>
                                <DialogTitle>Comprobante de Pago</DialogTitle>
                                <DialogDescription>
                                  Subido el {new Date(proof.created_at).toLocaleString('es-ES')}
                                </DialogDescription>
                              </DialogHeader>
                              <div className="space-y-4">
                                <div className="aspect-video bg-muted rounded-lg flex items-center justify-center">
                                  <p className="text-muted-foreground">Vista previa del comprobante</p>
                                </div>
                                {proof.ocr_text && (
                                  <div>
                                    <p className="font-medium mb-2">Texto extraído (OCR):</p>
                                    <p className="text-sm p-2 bg-muted rounded">{proof.ocr_text}</p>
                                  </div>
                                )}
                              </div>
                            </DialogContent>
                          </Dialog>

                          {proof.verification_status === 'pending' && (
                            <>
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button variant="outline" size="sm">
                                    <Check className="h-3 w-3 mr-1" />
                                    Verificar
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader>
                                    <DialogTitle>Verificar Comprobante</DialogTitle>
                                  </DialogHeader>
                                  <div className="space-y-4">
                                    <Textarea
                                      placeholder="Razón de verificación (opcional)"
                                      value={verificationReason}
                                      onChange={(e) => setVerificationReason(e.target.value)}
                                    />
                                    <div className="flex gap-2">
                                      <Button
                                        onClick={() => handleProofVerification(proof.id, 'verified')}
                                        disabled={updateProofMutation.isPending}
                                      >
                                        <Check className="h-4 w-4 mr-2" />
                                        Aprobar
                                      </Button>
                                      <Button
                                        variant="destructive"
                                        onClick={() => handleProofVerification(proof.id, 'rejected')}
                                        disabled={updateProofMutation.isPending}
                                      >
                                        <X className="h-4 w-4 mr-2" />
                                        Rechazar
                                      </Button>
                                    </div>
                                  </div>
                                </DialogContent>
                              </Dialog>
                            </>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Enhanced State Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Historial de Estados y Auditoría
          </CardTitle>
          <CardDescription>
            Cronología completa de cambios de estado con trazabilidad
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingTransitions ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex gap-4">
                  <Skeleton className="w-8 h-8 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3 w-1/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <StateTransitionTimeline
              transitions={stateTransitions || []}
              currentStatus={reservation.status}
            />
          )}
        </CardContent>
      </Card>

      {/* Enhanced Conversations */}
      {conversations && conversations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Conversaciones con el Cliente
            </CardTitle>
            <CardDescription>
              Historial completo de comunicaciones
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingConversations ? (
              <div className="space-y-3">
                {Array.from({ length: 2 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : (
              <ConversationHistory
                conversations={conversations}
                onSelectConversation={setSelectedConversation}
              />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// Sub-components
function StateTransitionTimeline({
  transitions,
  currentStatus
}: {
  transitions: ReservationStateTransition[]
  currentStatus: string
}) {
  return (
    <div className="space-y-4">
      {transitions.map((transition, index) => {
        const isLast = index === transitions.length - 1
        const fromConfig = statusConfig[transition.from_status as keyof typeof statusConfig]
        const toConfig = statusConfig[transition.to_status as keyof typeof statusConfig]

        return (
          <div key={transition.id} className="flex gap-4">
            <div className="flex flex-col items-center">
              <div className={`rounded-full p-2 ${toConfig?.bgColor || 'bg-muted'}`}>
                {toConfig?.icon ? (
                  <toConfig.icon className={`h-4 w-4 ${toConfig.color}`} />
                ) : (
                  <Activity className="h-4 w-4" />
                )}
              </div>
              {!isLast && <div className="w-px h-8 bg-border mt-2" />}
            </div>
            <div className="flex-1 pb-4">
              <div className="flex items-center gap-2 mb-1">
                <p className="font-medium">
                  {fromConfig?.label || transition.from_status} → {toConfig?.label || transition.to_status}
                </p>
                <Badge variant="outline" className="text-xs">
                  {transition.actor}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                {new Date(transition.created_at).toLocaleString('es-ES')}
              </p>
              {transition.reason && (
                <p className="text-sm mt-2 p-2 bg-muted rounded">
                  {transition.reason}
                </p>
              )}
              {transition.metadata && (
                <details className="mt-2">
                  <summary className="text-xs text-muted-foreground cursor-pointer">
                    Ver metadatos
                  </summary>
                  <pre className="text-xs mt-1 p-2 bg-muted rounded overflow-auto">
                    {JSON.stringify(transition.metadata, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function ConversationHistory({
  conversations,
  onSelectConversation
}: {
  conversations: any[]
  onSelectConversation: (id: string) => void
}) {
  return (
    <div className="space-y-3">
      {conversations.map((conversation) => (
        <div key={conversation.id} className="border rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <p className="font-medium">Conversación #{conversation.id.slice(-8)}</p>
              <Badge variant={conversation.open ? 'default' : 'secondary'}>
                {conversation.open ? 'Activa' : 'Cerrada'}
              </Badge>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onSelectConversation(conversation.id)}
            >
              <MessageSquare className="h-4 w-4 mr-2" />
              Ver Mensajes
            </Button>
          </div>
          <div className="text-sm text-muted-foreground">
            <p>Última actividad: {new Date(conversation.last_message_at || conversation.created_at).toLocaleString('es-ES')}</p>
            <p>Creada: {new Date(conversation.created_at).toLocaleString('es-ES')}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

function ReservationDetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-10 w-20" />
          <Skeleton className="h-10 w-32" />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-6 w-32" />
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex gap-4">
                <Skeleton className="w-8 h-8 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
})

export { EnhancedReservationDetail }