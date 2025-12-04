'use client'

import React from 'react'
import { notFound } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Edit2, Copy, ToggleLeft, ToggleRight, Trash2, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useActivity } from '@/lib/api/activities'
import { ActivityAnalytics } from '@/components/activities/activity-analytics'

interface ActivityDetailPageProps {
  params: Promise<{ id: string }>
}

export default function ActivityDetailPage({ params }: ActivityDetailPageProps) {
  const { id } = React.use(params)
  const { data: activity, isLoading, error } = useActivity(id)

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-muted rounded w-1/3 mb-2"></div>
          <div className="h-4 bg-muted rounded w-1/2"></div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <div className="h-64 bg-muted rounded animate-pulse"></div>
          </div>
          <div className="h-48 bg-muted rounded animate-pulse"></div>
        </div>
      </div>
    )
  }

  if (error || !activity) {
    notFound()
  }

  const formatPrice = (priceInCents: number, currency: string) => {
    const price = priceInCents / 100
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: currency.toUpperCase()
    }).format(price)
  }

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      active: { label: 'Activo', variant: 'default' as const },
      inactive: { label: 'Inactivo', variant: 'secondary' as const },
      draft: { label: 'Borrador', variant: 'outline' as const }
    }

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.inactive
    return (
      <Badge variant={config.variant}>
        {config.label}
      </Badge>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/activities">
                <ArrowLeft className="h-4 w-4 mr-1" />
                Volver a Actividades
              </Link>
            </Button>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{activity.title}</h1>
            {getStatusBadge(activity.status)}
          </div>
          {activity.description && (
            <p className="text-muted-foreground max-w-2xl">
              {activity.description}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link href={`/activities/${activity.id}/edit`}>
              <Edit2 className="h-4 w-4 mr-2" />
              Editar
            </Link>
          </Button>
          <Button variant="outline">
            <Copy className="h-4 w-4 mr-2" />
            Duplicar
          </Button>
          <Button variant="outline">
            {activity.status === 'active' ? (
              <>
                <ToggleLeft className="h-4 w-4 mr-2" />
                Desactivar
              </>
            ) : (
              <>
                <ToggleRight className="h-4 w-4 mr-2" />
                Activar
              </>
            )}
          </Button>
          <Button variant="destructive">
            <Trash2 className="h-4 w-4 mr-2" />
            Eliminar
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Detalles de la Actividad</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-1">
                    Precio Base
                  </h4>
                  <div className="text-2xl font-bold">
                    {formatPrice(activity.base_price_cents, activity.currency)}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    por persona
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-1">
                    Capacidad
                  </h4>
                  <div className="text-2xl font-bold">
                    {activity.capacity}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    personas máximo
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-1">
                    Proveedor
                  </h4>
                  <div className="text-lg font-semibold">
                    {activity.provider?.name || 'Sin proveedor'}
                  </div>
                  {activity.provider?.contact_email && (
                    <div className="text-sm text-muted-foreground">
                      {activity.provider.contact_email}
                    </div>
                  )}
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activity.duration_minutes && (
                  <div>
                    <h4 className="font-medium text-sm text-muted-foreground mb-1">
                      Duración
                    </h4>
                    <div className="text-lg font-semibold">
                      {activity.duration_minutes} minutos
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {Math.floor(activity.duration_minutes / 60)}h {activity.duration_minutes % 60}min
                    </div>
                  </div>
                )}

                {activity.location && (
                  <div>
                    <h4 className="font-medium text-sm text-muted-foreground mb-1">
                      Ubicación
                    </h4>
                    <div className="text-lg font-semibold">
                      {activity.location}
                    </div>
                  </div>
                )}
              </div>

              {activity.description && (
                <>
                  <Separator />
                  <div>
                    <h4 className="font-medium mb-2">Descripción Completa</h4>
                    <p className="text-muted-foreground leading-relaxed">
                      {activity.description}
                    </p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Información Adicional</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-1">
                    ID de Actividad
                  </h4>
                  <div className="font-mono text-sm bg-muted px-2 py-1 rounded">
                    {activity.id}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-1">
                    Moneda
                  </h4>
                  <div className="font-semibold">
                    {activity.currency.toUpperCase()}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-1">
                    Fecha de Creación
                  </h4>
                  <div>
                    {new Date(activity.created_at).toLocaleDateString('es-ES', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-1">
                    Última Actualización
                  </h4>
                  <div>
                    {new Date(activity.updated_at).toLocaleDateString('es-ES', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Acciones Rápidas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button className="w-full" variant="outline" asChild>
                <Link href={`/activities/${activity.id}/edit`}>
                  <Edit2 className="h-4 w-4 mr-2" />
                  Editar Actividad
                </Link>
              </Button>

              <Button className="w-full" variant="outline">
                <Copy className="h-4 w-4 mr-2" />
                Crear Copia
              </Button>

              <Separator />

              <Button
                className="w-full"
                variant={activity.status === 'active' ? 'outline' : 'default'}
              >
                {activity.status === 'active' ? (
                  <>
                    <ToggleLeft className="h-4 w-4 mr-2" />
                    Desactivar
                  </>
                ) : (
                  <>
                    <ToggleRight className="h-4 w-4 mr-2" />
                    Activar
                  </>
                )}
              </Button>

              <Button className="w-full" variant="destructive">
                <Trash2 className="h-4 w-4 mr-2" />
                Eliminar Actividad
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Estadísticas</CardTitle>
              <CardDescription>
                Métricas de la actividad
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center">
                <div className="text-2xl font-bold">0</div>
                <div className="text-sm text-muted-foreground">Reservas Totales</div>
              </div>

              <Separator />

              <div className="text-center">
                <div className="text-2xl font-bold">$0</div>
                <div className="text-sm text-muted-foreground">Ingresos Generados</div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Analytics Section */}
      <div className="mt-8">
        <h2 className="text-2xl font-bold tracking-tight mb-6">Análisis y Métricas</h2>
        <ActivityAnalytics activityId={activity.id} />
      </div>
    </div>
  )
}