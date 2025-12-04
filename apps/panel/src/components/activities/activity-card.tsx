'use client'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import {
  MoreHorizontal,
  Edit2,
  Copy,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Eye,
  MapPin,
  Users,
  Calendar,
  DollarSign,
  Clock
} from 'lucide-react'
import Link from 'next/link'
import { Activity } from '@/lib/schemas/activity'

interface ActivityCardProps {
  activity: Activity
  onToggleStatus?: (id: string) => void
  onDuplicate?: (id: string) => void
  onDelete?: (id: string) => void
}

export function ActivityCard({ activity, onToggleStatus, onDuplicate, onDelete }: ActivityCardProps) {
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
    <Card className="group hover:shadow-lg transition-all duration-200 border-border/50 hover:border-border">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="space-y-1 flex-1">
            <div className="flex items-center gap-2">
              <CardTitle className="text-lg line-clamp-1" title={activity.title}>
                {activity.title}
              </CardTitle>
              {getStatusBadge(activity.status)}
            </div>
            {activity.description && (
              <CardDescription className="line-clamp-2" title={activity.description}>
                {activity.description}
              </CardDescription>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <span className="sr-only">Abrir menú</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Acciones</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <Link href={`/activities/${activity.id}`}>
                  <Eye className="mr-2 h-4 w-4" />
                  Ver detalles
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/activities/${activity.id}/edit`}>
                  <Edit2 className="mr-2 h-4 w-4" />
                  Editar
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onDuplicate?.(activity.id)}>
                <Copy className="mr-2 h-4 w-4" />
                Duplicar
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onToggleStatus?.(activity.id)}>
                {activity.status === 'active' ? (
                  <>
                    <ToggleLeft className="mr-2 h-4 w-4" />
                    Desactivar
                  </>
                ) : (
                  <>
                    <ToggleRight className="mr-2 h-4 w-4" />
                    Activar
                  </>
                )}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => onDelete?.(activity.id)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Quick Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-2 text-sm">
            <DollarSign className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">
              {formatPrice(activity.base_price_cents, activity.currency)}
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span>{activity.capacity} personas</span>
          </div>
          {activity.duration_minutes && (
            <div className="flex items-center gap-2 text-sm">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>{activity.duration_minutes} min</span>
            </div>
          )}
          {activity.location && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground truncate">
              <MapPin className="h-4 w-4 flex-shrink-0" />
              <span className="truncate" title={activity.location}>{activity.location}</span>
            </div>
          )}
        </div>

        {/* Provider Info */}
        {activity.provider && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4" />
            <span>{activity.provider.name}</span>
          </div>
        )}

        {/* Meta Info */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2 border-t">
          <Calendar className="h-3 w-3" />
          <span>
            Creado {new Date(activity.created_at).toLocaleDateString('es-ES')}
          </span>
        </div>

        {/* Quick Actions */}
        <div className="flex gap-2 pt-2">
          <Button variant="outline" size="sm" asChild className="flex-1">
            <Link href={`/activities/${activity.id}`}>
              <Eye className="mr-1 h-3 w-3" />
              Ver
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild className="flex-1">
            <Link href={`/activities/${activity.id}/edit`}>
              <Edit2 className="mr-1 h-3 w-3" />
              Editar
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}