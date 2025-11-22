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
import { usePaymentStatistics, useRecentPayments } from '@/lib/api/payments'
import type { Payment } from '@/types/reservations'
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

// Payment status badge component
interface PaymentStatusBadgeProps {
  status: Payment['status']
}

function PaymentStatusBadge({ status }: PaymentStatusBadgeProps) {
  const variants: Record<Payment['status'], { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
    pending: { variant: 'outline', label: 'Pendiente' },
    paid: { variant: 'default', label: 'Pagado' },
    failed: { variant: 'destructive', label: 'Fallido' },
    refunded: { variant: 'secondary', label: 'Reembolsado' },
  }

  const config = variants[status]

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

// Recent payments table component
interface RecentPaymentsTableProps {
  payments: Payment[]
  isLoading: boolean
}

const RecentPaymentsTable = React.memo(function RecentPaymentsTable({ payments, isLoading }: RecentPaymentsTableProps) {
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

  if (!payments || payments.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        No hay pagos recientes
      </div>
    )
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>ID</TableHead>
          <TableHead>Monto</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead>Método</TableHead>
          <TableHead>Fecha</TableHead>
          <TableHead className="text-right">Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {payments.map((payment) => (
          <TableRow key={payment.id} className="cursor-pointer hover:bg-muted/50">
            <TableCell className="font-mono text-sm">
              {payment.id.substring(0, 8)}...
            </TableCell>
            <TableCell className="font-semibold">
              {formatCurrency(payment.amount_cents, payment.currency)}
            </TableCell>
            <TableCell>
              <PaymentStatusBadge status={payment.status} />
            </TableCell>
            <TableCell className="text-muted-foreground">
              {payment.payment_method || 'N/A'}
            </TableCell>
            <TableCell className="text-sm text-muted-foreground">
              {formatDate(payment.created_at)}
            </TableCell>
            <TableCell className="text-right">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push(`/reservations/${payment.reservation_id}`)}
              >
                <Eye className="h-4 w-4 mr-2" />
                Ver
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
})

// Main payments overview component
export function PaymentsOverview() {
  const router = useRouter()
  const { data: statistics, isLoading: statsLoading, error: statsError, refetch: refetchStats } = usePaymentStatistics()
  const { data: recentPayments, isLoading: paymentsLoading, error: paymentsError, refetch: refetchPayments } = useRecentPayments(20)

  const handleRefresh = React.useCallback(() => {
    refetchStats()
    refetchPayments()
  }, [refetchStats, refetchPayments])

  // Show error if both queries fail
  if (statsError && paymentsError) {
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
          title="Total Pagos"
          value={statsLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : statistics?.total || 0}
          description="Pagos en el sistema"
          icon={<CreditCard className="h-4 w-4" />}
        />
        <StatCard
          title="Pendientes"
          value={statsLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : statistics?.pending || 0}
          description={statistics ? formatCurrency(statistics.pendingAmount) : '€0.00'}
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          title="Completados"
          value={statsLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : statistics?.paid || 0}
          description={statistics ? formatCurrency(statistics.paidAmount) : '€0.00'}
          icon={<CheckCircle className="h-4 w-4" />}
        />
        <StatCard
          title="Pruebas Pendientes"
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

      {/* Payment Status Distribution */}
      {statistics && !statsLoading && (
        <Card>
          <CardHeader>
            <CardTitle>Distribución de Estados</CardTitle>
            <CardDescription>
              Resumen del estado de los pagos en el sistema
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
                  <span className="text-sm text-muted-foreground">{statistics.pending} pagos</span>
                  <span className="text-sm font-semibold">{formatCurrency(statistics.pendingAmount)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <span className="text-sm font-medium">Pagados</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm text-muted-foreground">{statistics.paid} pagos</span>
                  <span className="text-sm font-semibold">{formatCurrency(statistics.paidAmount)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-red-600" />
                  <span className="text-sm font-medium">Fallidos</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm text-muted-foreground">{statistics.failed} pagos</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-gray-600" />
                  <span className="text-sm font-medium">Reembolsados</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm text-muted-foreground">{statistics.refunded} pagos</span>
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
            Últimos 20 pagos registrados en el sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RecentPaymentsTable payments={recentPayments || []} isLoading={paymentsLoading} />
        </CardContent>
      </Card>
    </div>
  )
}
