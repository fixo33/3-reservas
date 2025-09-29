'use client'

import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Edit2,
  ArrowLeft,
  Building,
  Palmtree,
  Mail,
  Phone,
  Globe,
  MapPin,
  PhoneCall,
  Calendar,
  DollarSign
} from 'lucide-react'
import Link from 'next/link'
import { useProvider } from '@/lib/api/providers'
import { ProviderType } from '@/lib/schemas/provider'

export default function ProviderDetailPage() {
  const params = useParams()
  const router = useRouter()
  const providerId = params.id as string

  const { data: provider, isLoading, error } = useProvider(providerId)

  const getTypeIcon = (type: ProviderType) => {
    return type === 'accommodation' ? (
      <Building className="h-5 w-5" />
    ) : (
      <Palmtree className="h-5 w-5" />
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

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-muted animate-pulse rounded" />
        <div className="grid gap-6 md:grid-cols-2">
          <div className="h-64 bg-muted animate-pulse rounded" />
          <div className="h-64 bg-muted animate-pulse rounded" />
        </div>
      </div>
    )
  }

  if (error || !provider) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={() => router.back()}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver
          </Button>
        </div>
        <Card>
          <CardContent className="py-8">
            <div className="text-center">
              <p className="text-destructive">
                {error ? `Error: ${error.message}` : 'Proveedor no encontrado'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="outline" onClick={() => router.back()}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Volver
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{provider.name}</h1>
            {getTypeBadge(provider.type)}
          </div>
          <p className="text-muted-foreground">
            Detalles del proveedor
          </p>
        </div>
        <Button asChild>
          <Link href={`/providers/${provider.id}/edit`}>
            <Edit2 className="mr-2 h-4 w-4" />
            Editar
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Contact Information */}
        <Card>
          <CardHeader>
            <CardTitle>Información de Contacto</CardTitle>
            <CardDescription>
              Datos de contacto del proveedor
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {provider.contact_info.email && (
              <div className="flex items-center gap-3">
                <Mail className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-medium">{provider.contact_info.email}</p>
                  <p className="text-sm text-muted-foreground">Email</p>
                </div>
              </div>
            )}

            {provider.contact_info.phone && (
              <div className="flex items-center gap-3">
                <Phone className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-medium">{provider.contact_info.phone}</p>
                  <p className="text-sm text-muted-foreground">Teléfono principal</p>
                </div>
              </div>
            )}

            {provider.contact_info.emergency_contact && (
              <div className="flex items-center gap-3">
                <PhoneCall className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-medium">{provider.contact_info.emergency_contact}</p>
                  <p className="text-sm text-muted-foreground">Contacto de emergencia</p>
                </div>
              </div>
            )}

            {provider.contact_info.website && (
              <div className="flex items-center gap-3">
                <Globe className="h-5 w-5 text-muted-foreground" />
                <div>
                  <a
                    href={provider.contact_info.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-blue-600 hover:underline"
                  >
                    {provider.contact_info.website}
                  </a>
                  <p className="text-sm text-muted-foreground">Sitio web</p>
                </div>
              </div>
            )}

            {provider.contact_info.address && (
              <>
                <Separator />
                <div className="flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="font-medium">Dirección</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {provider.contact_info.address}
                    </p>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Business Information */}
        <Card>
          <CardHeader>
            <CardTitle>Información del Negocio</CardTitle>
            <CardDescription>
              Detalles comerciales y de configuración
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              {getTypeIcon(provider.type)}
              <div>
                <p className="font-medium">
                  {provider.type === 'accommodation' ? 'Proveedor de Alojamiento' : 'Proveedor de Actividades'}
                </p>
                <p className="text-sm text-muted-foreground">Tipo de servicio</p>
              </div>
            </div>

            {provider.pricing_rules?.base_price_cents && (
              <div className="flex items-center gap-3">
                <DollarSign className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="font-medium">
                    {formatPrice(provider.pricing_rules.base_price_cents, provider.pricing_rules.currency)}
                  </p>
                  <p className="text-sm text-muted-foreground">Precio base</p>
                </div>
              </div>
            )}

            <Separator />

            <div className="flex items-center gap-3">
              <Calendar className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="font-medium">
                  {new Date(provider.created_at).toLocaleDateString('es-ES', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}
                </p>
                <p className="text-sm text-muted-foreground">Fecha de registro</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Calendar className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="font-medium">
                  {new Date(provider.updated_at).toLocaleDateString('es-ES', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}
                </p>
                <p className="text-sm text-muted-foreground">Última actualización</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* TODO: Add activities/accommodations section */}
      <Card>
        <CardHeader>
          <CardTitle>
            {provider.type === 'accommodation' ? 'Alojamientos' : 'Actividades'} Asociadas
          </CardTitle>
          <CardDescription>
            {provider.type === 'accommodation'
              ? 'Alojamientos ofrecidos por este proveedor'
              : 'Actividades ofrecidas por este proveedor'
            }
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            {provider.type === 'accommodation'
              ? 'No hay alojamientos asociados a este proveedor'
              : 'No hay actividades asociadas a este proveedor'
            }
          </div>
        </CardContent>
      </Card>
    </div>
  )
}