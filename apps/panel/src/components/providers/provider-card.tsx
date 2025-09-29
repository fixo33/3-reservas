'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Building, Palmtree, Mail, Phone, Globe, MoreVertical, Edit2, Trash2, Eye } from 'lucide-react'
import Link from 'next/link'
import { Provider, ProviderType } from '@/lib/schemas/provider'

interface ProviderCardProps {
  provider: Provider
  onDelete?: (id: string) => void
}

export function ProviderCard({ provider, onDelete }: ProviderCardProps) {
  const getTypeIcon = (type: ProviderType) => {
    return type === 'accommodation' ? (
      <Building className="h-4 w-4" />
    ) : (
      <Palmtree className="h-4 w-4" />
    )
  }

  const getTypeBadge = (type: ProviderType) => {
    const typeConfig = {
      accommodation: { label: 'Alojamiento', variant: 'default' as const },
      activity: { label: 'Actividad', variant: 'secondary' as const }
    }

    const config = typeConfig[type]
    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        {getTypeIcon(type)}
        {config.label}
      </Badge>
    )
  }

  const formatPrice = (priceInCents: number, currency: string) => {
    if (!priceInCents) return null
    const price = priceInCents / 100
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: currency.toUpperCase()
    }).format(price)
  }

  const handleDelete = () => {
    if (confirm(`¿Estás seguro de que quieres eliminar el proveedor "${provider.name}"?`)) {
      onDelete?.(provider.id)
    }
  }

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <CardTitle className="text-lg">{provider.name}</CardTitle>
            {getTypeBadge(provider.type)}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Acciones</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <Link href={`/providers/${provider.id}`}>
                  <Eye className="mr-2 h-4 w-4" />
                  Ver detalles
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/providers/${provider.id}/edit`}>
                  <Edit2 className="mr-2 h-4 w-4" />
                  Editar
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive"
                onClick={handleDelete}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="space-y-3">
          {/* Contact Information */}
          <div className="space-y-2">
            {provider.contact_info.email && (
              <div className="flex items-center gap-2 text-sm">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span className="truncate">{provider.contact_info.email}</span>
              </div>
            )}

            {provider.contact_info.phone && (
              <div className="flex items-center gap-2 text-sm">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <span>{provider.contact_info.phone}</span>
              </div>
            )}

            {provider.contact_info.website && (
              <div className="flex items-center gap-2 text-sm">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <a
                  href={provider.contact_info.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline truncate"
                >
                  Sitio web
                </a>
              </div>
            )}
          </div>

          {/* Address */}
          {provider.contact_info.address && (
            <div className="text-sm text-muted-foreground">
              <p className="line-clamp-2">{provider.contact_info.address}</p>
            </div>
          )}

          {/* Pricing */}
          {provider.pricing_rules?.base_price_cents && (
            <div className="pt-2 border-t">
              <div className="text-sm">
                <span className="text-muted-foreground">Precio base: </span>
                <span className="font-medium">
                  {formatPrice(provider.pricing_rules.base_price_cents, provider.pricing_rules.currency)}
                </span>
              </div>
            </div>
          )}

          {/* Created Date */}
          <div className="pt-2 text-xs text-muted-foreground">
            Creado el {new Date(provider.created_at).toLocaleDateString('es-ES')}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}