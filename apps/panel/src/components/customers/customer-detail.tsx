'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Users,
  Calendar,
  Phone,
  CreditCard,
  MapPin,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react'
import { CustomerWithReservations } from '@/lib/schemas/customer'
import { SecurePhoneDisplay } from '@/components/shared/secure-phone-display'

interface CustomerDetailProps {
  customer: CustomerWithReservations
}

export function CustomerDetail({ customer }: CustomerDetailProps) {
  const reservations = customer.reservations || []

  const formatPrice = (priceInCents: number, currency: string) => {
    const price = priceInCents / 100
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: currency.toUpperCase()
    }).format(price)
  }

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; variant: any; icon: React.ReactNode }> = {
      confirmed: {
        label: 'Confirmada',
        variant: 'default',
        icon: <CheckCircle className="h-3 w-3" />
      },
      pending: {
        label: 'Pendiente',
        variant: 'secondary',
        icon: <Clock className="h-3 w-3" />
      },
      cancelled: {
        label: 'Cancelada',
        variant: 'destructive',
        icon: <XCircle className="h-3 w-3" />
      },
      completed: {
        label: 'Completada',
        variant: 'outline',
        icon: <CheckCircle className="h-3 w-3" />
      }
    }

    const config = statusConfig[status] || statusConfig.pending
    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        {config.icon}
        {config.label}
      </Badge>
    )
  }

  const calculateTotalSpent = () => {
    return reservations
      .filter(r => r.status === 'confirmed' || r.status === 'completed')
      .reduce((total, r) => total + r.total_amount_cents, 0)
  }

  const totalSpent = calculateTotalSpent()

  return (
    <div className="space-y-6">
      {/* Customer Information */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Información Personal
            </CardTitle>
            <CardDescription>
              Datos del cliente
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Nombre</p>
              <p className="text-lg font-semibold">{customer.name}</p>
            </div>

            <Separator />

            <div>
              <p className="text-sm font-medium text-muted-foreground">Teléfono</p>
              <SecurePhoneDisplay
                phoneE164={customer.phone_e164}
                showCopyButton
                showCallButton
                className="mt-1"
              />
            </div>

            <Separator />

            <div className="flex items-center gap-3">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Cliente desde</p>
                <p className="text-sm text-muted-foreground">
                  {new Date(customer.created_at).toLocaleDateString('es-ES', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Resumen de Actividad
            </CardTitle>
            <CardDescription>
              Estadísticas del cliente
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center">
                <p className="text-2xl font-bold">{reservations.length}</p>
                <p className="text-sm text-muted-foreground">Reservas totales</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold">
                  {reservations.filter(r => r.status === 'confirmed').length}
                </p>
                <p className="text-sm text-muted-foreground">Reservas confirmadas</p>
              </div>
            </div>

            <Separator />

            <div>
              <p className="text-sm font-medium text-muted-foreground">Total gastado</p>
              <p className="text-xl font-bold">
                {totalSpent > 0 ? formatPrice(totalSpent, 'cop') : 'Sin gastos registrados'}
              </p>
            </div>

            <Separator />

            <div>
              <p className="text-sm font-medium text-muted-foreground">Última actividad</p>
              <p className="text-sm">
                {reservations.length > 0
                  ? new Date(Math.max(...reservations.map(r => new Date(r.date).getTime()))).toLocaleDateString('es-ES')
                  : 'Sin actividad reciente'
                }
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Reservations History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            Historial de Reservas
          </CardTitle>
          <CardDescription>
            Todas las reservas realizadas por este cliente
          </CardDescription>
        </CardHeader>
        <CardContent>
          {reservations.length === 0 ? (
            <div className="text-center py-8">
              <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">Este cliente no tiene reservas registradas</p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Actividad</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reservations.map((reservation) => (
                    <TableRow key={reservation.id}>
                      <TableCell className="font-medium">
                        {reservation.activity_title}
                      </TableCell>
                      <TableCell>
                        {new Date(reservation.date).toLocaleDateString('es-ES', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        })}
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(reservation.status)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatPrice(reservation.total_amount_cents, reservation.currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}