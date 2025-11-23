'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import {
  CreditCard,
  CheckCircle,
  XCircle,
  Clock,
  TrendingUp,
  AlertCircle,
  ArrowRight,
  Eye,
  RefreshCw,
  Loader2,
} from 'lucide-react'
import { usePaymentProofStatistics, useRecentPaymentProofs } from '@/lib/api/payment-proofs'
import type { PaymentProofWithReservation } from '@/types/reservations'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'

// Format currency helper
function formatCurrency(cents: number, currency: string = 'EUR'): string {
  const amount = cents / 100
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: currency,
  }).format(amount)
}

// Format date helper
function formatDate(dateString: string): string {
  return new Intl.DateTimeFormat('es-ES', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateString))
}

// Payment proof verification status badge component
interface VerificationStatusBadgeProps {
  status: 'pending' | 'verified' | 'rejected' | 'manual_review'
}

function VerificationStatusBadge({ status }: VerificationStatusBadgeProps) {
  const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
    pending: { variant: 'outline', label: 'Pendiente' },
    verified: { variant: 'default', label: 'Verificado' },
    rejected: { variant: 'destructive', label: 'Rechazado' },
    manual_review: { variant: 'secondary', label: 'Revisión Manual' },
  }

  const config = variants[status] || variants.pending

  return (
    <Badge variant={config.variant}>
      {config.label}
    </Badge>
  )
}

// Statistics card component
interface StatCardProps {
  title: string
  value: string | number | React.ReactNode
  description?: string
  icon: React.ReactNode
  trend?: {
    value: number
    isPositive: boolean
  }
}

const StatCard = React.memo(function StatCard({ title, value, description, icon, trend }: StatCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className="text-muted-foreground">{icon}</div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {description && (
          <p className="text-xs text-muted-foreground mt-1">{description}</p>
        )}
        {trend && (
          <div className={`flex items-center gap-1 text-xs mt-2 ${trend.isPositive ? 'text-green-600' : 'text-red-600'}`}>
            <TrendingUp className="h-3 w-3" />
            <span>{trend.value}%</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
})

// Recent payment proofs table component
interface RecentProofsTableProps {
  proofs: PaymentProofWithReservation[]
  isLoading: boolean
}

const RecentProofsTable = React.memo(function RecentProofsTable({ proofs, isLoading }: RecentProofsTableProps) {
  const router = useRouter()

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
            </div>
            <Skeleton className="h-6 w-20" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    )
  }

  if (!proofs || proofs.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        No hay comprobantes de pago recientes
      </div>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>ID Comprobante</TableHead>
          <TableHead>Monto</TableHead>
          <TableHead>Estado Verificación</TableHead>
          <TableHead>Reserva</TableHead>
          <TableHead>Fecha</TableHead>
          <TableHead className="text-right">Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {proofs.map((proof) => {
          const reservation = proof.reservations

          // Skip if reservation data is missing
          if (!reservation) {
            return null
          }

          return (
            <TableRow key={proof.id} className="cursor-pointer hover:bg-muted/50">
              <TableCell className="font-mono text-sm">
                {proof.id.substring(0, 8)}...
              </TableCell>
              <TableCell className="font-semibold">
                {formatCurrency(reservation.amount_cents || 0, reservation.currency || 'EUR')}
              </TableCell>
              <TableCell>
                <VerificationStatusBadge status={proof.verification_status} />
              </TableCell>
              <TableCell className="text-muted-foreground text-sm">
                {reservation.id.substring(0, 8)}...
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {formatDate(proof.created_at)}
              </TableCell>
              <TableCell className="text-right">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => router.push(`/reservations/${reservation.id}`)}
                >
                  <Eye className="h-4 w-4 mr-2" />
                  Ver
                </Button>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
})

// Main payments overview component
export function PaymentsOverview() {
  const router = useRouter()
  const { data: statistics, isLoading: statsLoading, error: statsError, refetch: refetchStats } = usePaymentProofStatistics()
  const { data: recentProofs, isLoading: proofsLoading, error: proofsError, refetch: refetchProofs } = useRecentPaymentProofs(20)

  const handleRefresh = React.useCallback(() => {
    refetchStats()
    refetchProofs()
  }, [refetchStats, refetchProofs])

  // Show error if both queries fail
  if (statsError && proofsError) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Error al cargar los datos de pagos. Por favor, intenta de nuevo.
          <Button variant="outline" size="sm" onClick={handleRefresh} className="ml-4">
            <RefreshCw className="h-4 w-4 mr-2" />
            Reintentar
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Comprobantes"
          value={statsLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : statistics?.total || 0}
          description="Comprobantes registrados"
          icon={<CreditCard className="h-4 w-4" />}
        />
        <StatCard
          title="Pendientes"
          value={statsLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : statistics?.pending || 0}
          description={statistics ? formatCurrency(statistics.pendingAmount) : '€0.00'}
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          title="Verificados"
          value={statsLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : statistics?.verified || 0}
          description={statistics ? formatCurrency(statistics.verifiedAmount) : '€0.00'}
          icon={<CheckCircle className="h-4 w-4" />}
        />
        <StatCard
          title="Requieren Revisión"
          value={statsLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : statistics?.pendingProofsCount || 0}
          description="Requieren verificación"
          icon={<AlertCircle className="h-4 w-4" />}
        />
      </div>

      {/* Quick Actions Card */}
      <Card>
        <CardHeader>
          <CardTitle>Acciones Rápidas</CardTitle>
          <CardDescription>
            Accede a las funciones principales de gestión de pagos
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <Button
              onClick={() => router.push('/payments/review')}
              size="lg"
              className="flex items-center gap-2"
            >
              <CheckCircle className="h-5 w-5" />
              Ir a Revisión de Pagos
              <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
            <Button
              onClick={handleRefresh}
              variant="outline"
              size="lg"
              className="flex items-center gap-2"
            >
              <RefreshCw className="h-5 w-5" />
              Actualizar Datos
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Verification Status Distribution */}
      {statistics && !statsLoading && (
        <Card>
          <CardHeader>
            <CardTitle>Distribución de Estados de Verificación</CardTitle>
            <CardDescription>
              Resumen del estado de verificación de comprobantes de pago
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-yellow-600" />
                  <span className="text-sm font-medium">Pendientes</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm text-muted-foreground">{statistics.pending} comprobantes</span>
                  <span className="text-sm font-semibold">{formatCurrency(statistics.pendingAmount)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <span className="text-sm font-medium">Verificados</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm text-muted-foreground">{statistics.verified} comprobantes</span>
                  <span className="text-sm font-semibold">{formatCurrency(statistics.verifiedAmount)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-red-600" />
                  <span className="text-sm font-medium">Rechazados</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm text-muted-foreground">{statistics.rejected} comprobantes</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-orange-600" />
                  <span className="text-sm font-medium">Revisión Manual</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm text-muted-foreground">{statistics.manualReview} comprobantes</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle>Actividad Reciente</CardTitle>
          <CardDescription>
            Últimos 20 comprobantes de pago registrados en el sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RecentProofsTable proofs={recentProofs || []} isLoading={proofsLoading} />
        </CardContent>
      </Card>
    </div>
  )
}
