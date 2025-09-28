'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  TrendingUp,
  TrendingDown,
  Users,
  DollarSign,
  Calendar,
  Star,
  Activity as ActivityIcon,
  BarChart3
} from 'lucide-react'

interface ActivityAnalyticsProps {
  activityId: string
  analytics?: {
    totalReservations: number
    totalRevenue: number
    averageRating: number
    capacityUtilization: number
    monthlyTrend: number
    popularTimeSlots: Array<{ time: string; count: number }>
    recentBookings: Array<{ date: string; count: number }>
  }
}

export function ActivityAnalytics({ activityId, analytics }: ActivityAnalyticsProps) {
  // Mock analytics data si no se proporciona
  const mockAnalytics = {
    totalReservations: 24,
    totalRevenue: 1800000, // En centavos
    averageRating: 4.6,
    capacityUtilization: 78,
    monthlyTrend: 12.5,
    popularTimeSlots: [
      { time: '09:00', count: 8 },
      { time: '14:00', count: 12 },
      { time: '16:00', count: 6 }
    ],
    recentBookings: [
      { date: '2025-01-20', count: 3 },
      { date: '2025-01-21', count: 5 },
      { date: '2025-01-22', count: 2 },
      { date: '2025-01-23', count: 4 },
      { date: '2025-01-24', count: 3 }
    ]
  }

  const data = analytics || mockAnalytics

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP'
    }).format(amount / 100)
  }

  const getTrendIcon = (trend: number) => {
    return trend > 0 ? (
      <TrendingUp className="h-4 w-4 text-green-600" />
    ) : (
      <TrendingDown className="h-4 w-4 text-red-600" />
    )
  }

  const getTrendColor = (trend: number) => {
    return trend > 0 ? 'text-green-600' : 'text-red-600'
  }

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Reservas</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.totalReservations}</div>
            <div className="flex items-center space-x-1 text-xs text-muted-foreground">
              {getTrendIcon(data.monthlyTrend)}
              <span className={getTrendColor(data.monthlyTrend)}>
                {Math.abs(data.monthlyTrend)}% vs mes anterior
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ingresos Totales</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(data.totalRevenue)}</div>
            <div className="flex items-center space-x-1 text-xs text-muted-foreground">
              {getTrendIcon(data.monthlyTrend)}
              <span className={getTrendColor(data.monthlyTrend)}>
                {Math.abs(data.monthlyTrend)}% vs mes anterior
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Calificación Promedio</CardTitle>
            <Star className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.averageRating}</div>
            <div className="flex items-center space-x-1">
              {Array.from({ length: 5 }).map((_, index) => (
                <Star
                  key={index}
                  className={`h-3 w-3 ${
                    index < Math.floor(data.averageRating)
                      ? 'text-yellow-400 fill-current'
                      : 'text-muted-foreground'
                  }`}
                />
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ocupación</CardTitle>
            <ActivityIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.capacityUtilization}%</div>
            <Progress value={data.capacityUtilization} className="mt-2" />
          </CardContent>
        </Card>
      </div>

      {/* Detailed Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Popular Time Slots */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Horarios Populares
            </CardTitle>
            <CardDescription>
              Los horarios más solicitados para esta actividad
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.popularTimeSlots.map((slot, index) => {
                const maxCount = Math.max(...data.popularTimeSlots.map(s => s.count))
                const percentage = (slot.count / maxCount) * 100

                return (
                  <div key={slot.time} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{slot.time}</span>
                      <Badge variant="secondary">{slot.count} reservas</Badge>
                    </div>
                    <Progress value={percentage} className="h-2" />
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Actividad Reciente
            </CardTitle>
            <CardDescription>
              Reservas de los últimos 5 días
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.recentBookings.map((booking, index) => {
                const maxCount = Math.max(...data.recentBookings.map(b => b.count))
                const percentage = (booking.count / maxCount) * 100

                return (
                  <div key={booking.date} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">
                        {new Date(booking.date).toLocaleDateString('es-ES', {
                          month: 'short',
                          day: 'numeric'
                        })}
                      </span>
                      <Badge variant="outline">{booking.count} reservas</Badge>
                    </div>
                    <Progress value={percentage} className="h-2" />
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Summary Insights */}
      <Card>
        <CardHeader>
          <CardTitle>Insights y Recomendaciones</CardTitle>
          <CardDescription>
            Análisis automático basado en el rendimiento de la actividad
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {data.capacityUtilization > 80 && (
              <div className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-950 rounded-lg">
                <TrendingUp className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <p className="font-medium text-green-800 dark:text-green-200">
                    Alta Demanda
                  </p>
                  <p className="text-sm text-green-700 dark:text-green-300">
                    Esta actividad tiene una ocupación del {data.capacityUtilization}%.
                    Considera aumentar la capacidad o crear horarios adicionales.
                  </p>
                </div>
              </div>
            )}

            {data.averageRating >= 4.5 && (
              <div className="flex items-start gap-3 p-3 bg-yellow-50 dark:bg-yellow-950 rounded-lg">
                <Star className="h-5 w-5 text-yellow-600 mt-0.5" />
                <div>
                  <p className="font-medium text-yellow-800 dark:text-yellow-200">
                    Excelente Calificación
                  </p>
                  <p className="text-sm text-yellow-700 dark:text-yellow-300">
                    Con una calificación de {data.averageRating}, esta actividad es muy apreciada.
                    Úsala como modelo para otras actividades.
                  </p>
                </div>
              </div>
            )}

            {data.monthlyTrend > 0 && (
              <div className="flex items-start gap-3 p-3 bg-blue-50 dark:bg-blue-950 rounded-lg">
                <TrendingUp className="h-5 w-5 text-blue-600 mt-0.5" />
                <div>
                  <p className="font-medium text-blue-800 dark:text-blue-200">
                    Tendencia Positiva
                  </p>
                  <p className="text-sm text-blue-700 dark:text-blue-300">
                    Las reservas han aumentado un {data.monthlyTrend}% este mes.
                    El momento es ideal para promocionar esta actividad.
                  </p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}