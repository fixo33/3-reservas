'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  Building,
  Palmtree,
  TrendingUp,
  TrendingDown,
  Users,
  DollarSign,
  Activity as ActivityIcon,
} from 'lucide-react'
import { useProvidersList } from '@/lib/api/providers'

interface ProviderAnalyticsData {
  providerId: string
  providerName: string
  providerType: 'accommodation' | 'activity'
  totalActivities: number
  totalReservations: number
  totalRevenue: number
  averageRating: number
  monthlyTrend: number
}

interface ProviderAnalyticsProps {
  analytics?: ProviderAnalyticsData[]
}

export function ProviderAnalytics({ analytics }: ProviderAnalyticsProps) {
  const { data: providers } = useProvidersList()

  // Mock analytics data if not provided
  const mockAnalytics: ProviderAnalyticsData[] = providers?.map((provider, index) => ({
    providerId: provider.id,
    providerName: provider.name,
    providerType: provider.type,
    totalActivities: Math.floor(Math.random() * 10) + 1,
    totalReservations: Math.floor(Math.random() * 50) + 10,
    totalRevenue: Math.floor(Math.random() * 5000000) + 1000000,
    averageRating: 3.5 + Math.random() * 1.5,
    monthlyTrend: (Math.random() - 0.5) * 30,
  })) || []

  const data = analytics || mockAnalytics

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
    }).format(amount / 100)
  }

  const getProviderIcon = (type: 'accommodation' | 'activity') => {
    return type === 'accommodation' ? (
      <Building className="h-4 w-4" />
    ) : (
      <Palmtree className="h-4 w-4" />
    )
  }

  const getTrendIcon = (trend: number) => {
    return trend > 0 ? (
      <TrendingUp className="h-3 w-3 text-green-600" />
    ) : (
      <TrendingDown className="h-3 w-3 text-red-600" />
    )
  }

  const getTrendColor = (trend: number) => {
    return trend > 0 ? 'text-green-600' : 'text-red-600'
  }

  // Calculate totals
  const totals = data.reduce(
    (acc, provider) => ({
      activities: acc.activities + provider.totalActivities,
      reservations: acc.reservations + provider.totalReservations,
      revenue: acc.revenue + provider.totalRevenue,
    }),
    { activities: 0, reservations: 0, revenue: 0 }
  )

  // Sort providers by revenue
  const sortedData = [...data].sort((a, b) => b.totalRevenue - a.totalRevenue)

  if (data.length === 0) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="text-center text-muted-foreground">
            No hay datos de proveedores disponibles
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Proveedores</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.length}</div>
            <p className="text-xs text-muted-foreground">
              {data.filter(p => p.providerType === 'activity').length} actividades, {' '}
              {data.filter(p => p.providerType === 'accommodation').length} alojamientos
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Actividades</CardTitle>
            <ActivityIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totals.activities}</div>
            <p className="text-xs text-muted-foreground">
              {totals.reservations} reservas totales
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ingresos Totales</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(totals.revenue)}</div>
            <p className="text-xs text-muted-foreground">
              De todos los proveedores
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Providers Performance Table */}
      <Card>
        <CardHeader>
          <CardTitle>Rendimiento por Proveedor</CardTitle>
          <CardDescription>
            Comparación de métricas clave entre proveedores
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {sortedData.map((provider, index) => {
              const revenuePercentage = totals.revenue > 0
                ? (provider.totalRevenue / totals.revenue) * 100
                : 0

              return (
                <div key={provider.providerId} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 flex-1">
                      <Badge variant="outline" className="flex items-center gap-1">
                        {getProviderIcon(provider.providerType)}
                      </Badge>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{provider.providerName}</p>
                          {index < 3 && (
                            <Badge variant="secondary" className="text-xs">
                              Top {index + 1}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                          <span>{provider.totalActivities} actividades</span>
                          <span>•</span>
                          <span>{provider.totalReservations} reservas</span>
                          <span>•</span>
                          <span>⭐ {provider.averageRating.toFixed(1)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{formatCurrency(provider.totalRevenue)}</p>
                      <div className="flex items-center justify-end gap-1 text-xs">
                        {getTrendIcon(provider.monthlyTrend)}
                        <span className={getTrendColor(provider.monthlyTrend)}>
                          {Math.abs(provider.monthlyTrend).toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  </div>
                  <Progress value={revenuePercentage} className="h-2" />
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Provider Type Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palmtree className="h-5 w-5" />
              Proveedores de Actividades
            </CardTitle>
            <CardDescription>
              Rendimiento de proveedores de actividades turísticas
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.filter(p => p.providerType === 'activity').length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No hay proveedores de actividades
              </p>
            ) : (
              <div className="space-y-3">
                {data
                  .filter(p => p.providerType === 'activity')
                  .slice(0, 5)
                  .map(provider => {
                    const maxRevenue = Math.max(
                      ...data.filter(p => p.providerType === 'activity').map(p => p.totalRevenue)
                    )
                    const percentage = (provider.totalRevenue / maxRevenue) * 100

                    return (
                      <div key={provider.providerId} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium truncate">{provider.providerName}</span>
                          <span className="text-muted-foreground ml-2">
                            {formatCurrency(provider.totalRevenue)}
                          </span>
                        </div>
                        <Progress value={percentage} className="h-1.5" />
                      </div>
                    )
                  })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building className="h-5 w-5" />
              Proveedores de Alojamiento
            </CardTitle>
            <CardDescription>
              Rendimiento de proveedores de alojamiento
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.filter(p => p.providerType === 'accommodation').length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No hay proveedores de alojamiento
              </p>
            ) : (
              <div className="space-y-3">
                {data
                  .filter(p => p.providerType === 'accommodation')
                  .slice(0, 5)
                  .map(provider => {
                    const maxRevenue = Math.max(
                      ...data.filter(p => p.providerType === 'accommodation').map(p => p.totalRevenue)
                    )
                    const percentage = (provider.totalRevenue / maxRevenue) * 100

                    return (
                      <div key={provider.providerId} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium truncate">{provider.providerName}</span>
                          <span className="text-muted-foreground ml-2">
                            {formatCurrency(provider.totalRevenue)}
                          </span>
                        </div>
                        <Progress value={percentage} className="h-1.5" />
                      </div>
                    )
                  })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}