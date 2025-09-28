'use client'

import { ExternalLink, Globe, MessageSquare, Shield, Info, CheckCircle, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useAuthStore } from '@/stores/auth'

interface ExternalSystem {
  id: string
  name: string
  description: string
  url: string
  icon: React.ComponentType<{ className?: string }>
  status: 'active' | 'inactive' | 'maintenance'
  adminOnly: boolean
  documentation?: string
}

const externalSystems: ExternalSystem[] = [
  {
    id: 'evolution-api',
    name: 'Evolution API',
    description: 'Panel de administración para configurar WhatsApp y gestionar instancias de mensajería.',
    url: process.env.NEXT_PUBLIC_EVOLUTION_API_URL || 'https://evolution-api.example.com',
    icon: MessageSquare,
    status: 'active',
    adminOnly: true,
    documentation: 'Configura instancias de WhatsApp, webhooks, y parámetros de mensajería automática.'
  },
  {
    id: 'system-monitoring',
    name: 'Monitoreo del Sistema',
    description: 'Acceso al panel de monitoreo y métricas del sistema.',
    url: process.env.NEXT_PUBLIC_MONITORING_URL || '#',
    icon: Shield,
    status: 'active',
    adminOnly: true,
    documentation: 'Visualiza métricas de rendimiento, logs de errores, y estado de servicios.'
  }
]

export function ExternalConfig() {
  const { user } = useAuthStore()

  const isAdmin = user?.app_metadata?.role === 'admin' || user?.user_metadata?.role === 'admin'

  const handleExternalLink = (url: string, systemName: string) => {
    if (url === '#') {
      return
    }

    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const getStatusColor = (status: ExternalSystem['status']) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
      case 'inactive':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300'
      case 'maintenance':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300'
    }
  }

  const getStatusIcon = (status: ExternalSystem['status']) => {
    switch (status) {
      case 'active':
        return <CheckCircle className="h-4 w-4" />
      case 'inactive':
        return <AlertCircle className="h-4 w-4" />
      case 'maintenance':
        return <AlertCircle className="h-4 w-4" />
      default:
        return <AlertCircle className="h-4 w-4" />
    }
  }

  const getStatusText = (status: ExternalSystem['status']) => {
    switch (status) {
      case 'active':
        return 'Activo'
      case 'inactive':
        return 'Inactivo'
      case 'maintenance':
        return 'Mantenimiento'
      default:
        return 'Desconocido'
    }
  }

  if (!isAdmin) {
    return (
      <div className="text-center py-8">
        <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-medium mb-2">Acceso Restringido</h3>
        <p className="text-muted-foreground">
          Solo los administradores pueden acceder a la configuración de sistemas externos.
        </p>
      </div>
    )
  }

  return (
    <TooltipProvider>
      <div className="space-y-4">
        {externalSystems.map((system) => {
          const IconComponent = system.icon

          return (
            <Card key={system.id} className="transition-all hover:shadow-md">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg">
                      <IconComponent className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{system.name}</CardTitle>
                      <CardDescription className="mt-1">
                        {system.description}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={getStatusColor(system.status)}>
                      {getStatusIcon(system.status)}
                      <span className="ml-1">{getStatusText(system.status)}</span>
                    </Badge>
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                <div className="space-y-3">
                  {system.documentation && (
                    <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-lg">
                      <Info className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                      <p className="text-sm text-muted-foreground">
                        {system.documentation}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Globe className="h-4 w-4" />
                      <span>Sistema externo</span>
                      {system.adminOnly && (
                        <Badge variant="secondary" className="text-xs">
                          Solo administradores
                        </Badge>
                      )}
                    </div>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant={system.status === 'active' ? 'default' : 'secondary'}
                          size="sm"
                          onClick={() => handleExternalLink(system.url, system.name)}
                          disabled={system.status !== 'active' || system.url === '#'}
                          className="gap-2"
                        >
                          Acceder
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Se abrirá en una nueva pestaña</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}

        <div className="mt-6 p-4 bg-muted/50 rounded-lg">
          <div className="flex items-start gap-2">
            <Info className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div className="text-sm text-muted-foreground">
              <p className="font-medium mb-1">Información de Seguridad</p>
              <p>
                Los enlaces a sistemas externos se abren en pestañas nuevas con configuraciones de seguridad apropiadas.
                Asegúrate de que tu navegador permita ventanas emergentes para este sitio.
              </p>
            </div>
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}