'use client'

import * as React from 'react'
import { AlertCircle, ExternalLink, Settings } from 'lucide-react'
import { ChatwootIframe } from '@/components/integrations/chatwoot-iframe'
import { ErrorBoundary } from '@/components/shared/error-boundary'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { getChatwootConfig, buildChatwootUrl, validateChatwootConfig, isChatwootConfigured } from '@/lib/config/chatwoot'
import { ChatwootAuthProvider, ChatwootAuthGuard, useChatwootAuth } from '@/components/integrations/chatwoot-auth'

function ConversationsErrorFallback({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <div className="container mx-auto p-6">
      <div className="mb-6">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/">Dashboard</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Conversaciones</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <div className="flex items-center gap-2">
            <AlertCircle className="h-6 w-6 text-destructive" />
            <CardTitle>Error de configuración</CardTitle>
          </div>
          <CardDescription>
            No se pudo cargar la sección de conversaciones
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Detalles del error</AlertTitle>
            <AlertDescription className="mt-2">
              {error.message}
            </AlertDescription>
          </Alert>

          <div className="text-sm text-muted-foreground">
            <p>Para resolver este problema:</p>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>Configure las variables de entorno NEXT_PUBLIC_CHATWOOT_URL y NEXT_PUBLIC_CHATWOOT_ACCOUNT_ID</li>
              <li>Confirme que la instancia de Chatwoot esté accesible</li>
              <li>Revise la configuración de CORS en Chatwoot</li>
            </ul>
          </div>

          <div className="flex gap-2 pt-4">
            <Button onClick={retry}>
              Reintentar
            </Button>
            <Button variant="outline" asChild>
              <a href="/settings" className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                Configuración
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function ConversationsContent() {
  const [chatwootUrl, setChatwootUrl] = React.useState<string>('')
  const [configError, setConfigError] = React.useState<string | null>(null)

  React.useEffect(() => {
    try {
      if (!isChatwootConfigured()) {
        setConfigError('Chatwoot no está configurado. Configure las variables de entorno NEXT_PUBLIC_CHATWOOT_URL y NEXT_PUBLIC_CHATWOOT_ACCOUNT_ID')
        return
      }

      const config = getChatwootConfig()
      const validation = validateChatwootConfig(config)

      if (!validation.isValid) {
        setConfigError(validation.errors.join(', '))
        return
      }

      const url = buildChatwootUrl()
      setChatwootUrl(url)
      setConfigError(null)
    } catch (error) {
      setConfigError(error instanceof Error ? error.message : 'Error de configuración desconocido')
    }
  }, [])

  const handleIframeLoad = React.useCallback(() => {
    console.log('Chatwoot iframe loaded successfully')
  }, [])

  const handleIframeError = React.useCallback((error: Error) => {
    console.error('Chatwoot iframe error:', error)
  }, [])

  if (configError) {
    throw new Error(configError)
  }

  if (!chatwootUrl) {
    return (
      <div className="container mx-auto p-6">
        <div className="mb-6">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="/">Dashboard</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Conversaciones</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
        <div className="text-center py-12">
          <p className="text-muted-foreground">Cargando configuración...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 h-full flex flex-col">
      <div className="mb-6">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/">Dashboard</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Conversaciones</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Conversaciones</h1>
          <p className="text-muted-foreground">
            Gestiona las conversaciones de clientes usando Chatwoot
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => window.open(chatwootUrl, '_blank')}
          className="flex items-center gap-2"
        >
          <ExternalLink className="h-4 w-4" />
          Abrir en nueva pestaña
        </Button>
      </div>

      <div className="flex-1 min-h-0">
        <ChatwootIframe
          url={chatwootUrl}
          title="Chatwoot Conversations"
          onLoad={handleIframeLoad}
          onError={handleIframeError}
          className="h-full w-full rounded-lg border"
        />
      </div>
    </div>
  )
}

function AuthenticatedConversations() {
  const { isAuthenticated, error } = useChatwootAuth()

  if (error) {
    throw new Error(`Error de autenticación: ${error}`)
  }

  return (
    <ChatwootAuthGuard
      requireAuth={true}
      fallback={
        <div className="container mx-auto p-6">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Autenticación requerida</AlertTitle>
            <AlertDescription>
              Configurando acceso a Chatwoot...
            </AlertDescription>
          </Alert>
        </div>
      }
    >
      <ConversationsContent />
    </ChatwootAuthGuard>
  )
}

export default function ConversationsPage() {
  return (
    <ErrorBoundary fallback={ConversationsErrorFallback}>
      <ChatwootAuthProvider>
        <AuthenticatedConversations />
      </ChatwootAuthProvider>
    </ErrorBoundary>
  )
}