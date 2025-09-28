'use client'

import * as React from 'react'
import { RefreshCw, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'

export interface ChatwootIframeProps {
  url: string
  width?: string | number
  height?: string | number
  title?: string
  sandbox?: string[]
  allowFullscreen?: boolean
  onLoad?: () => void
  onError?: (error: Error) => void
  className?: string
}

export interface ChatwootIframeState {
  isLoading: boolean
  hasError: boolean
  error?: Error
  isConnected: boolean
}

export interface ChatwootConfig {
  baseUrl: string
  accountId?: string
  accessToken?: string
  enablePostMessage?: boolean
  allowedOrigins?: string[]
}

const defaultSandboxPermissions = [
  'allow-same-origin',
  'allow-scripts',
  'allow-forms',
  'allow-popups',
  'allow-popups-to-escape-sandbox'
]

function IframeSkeleton() {
  return (
    <div className="w-full h-full min-h-[600px] p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-8 w-8 rounded" />
      </div>

      <div className="border rounded-lg p-4 space-y-4">
        <div className="flex items-center gap-4">
          <Skeleton className="h-8 w-8 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-48" />
          </div>
        </div>

        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-start gap-3">
              <Skeleton className="h-6 w-6 rounded-full mt-1" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-16 w-full rounded border" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function ErrorFallback({
  error,
  retry,
  chatwootUrl
}: {
  error: Error
  retry: () => void
  chatwootUrl: string
}) {
  return (
    <Card className="w-full h-full min-h-[600px] flex items-center justify-center">
      <div className="text-center p-6 max-w-md">
        <CardHeader>
          <CardTitle className="text-lg text-destructive">
            Error al cargar Chatwoot
          </CardTitle>
          <CardDescription>
            No se pudo cargar la interfaz de conversaciones
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {process.env.NODE_ENV === 'development' && (
            <Alert variant="destructive">
              <AlertDescription className="text-sm font-mono">
                {error.message}
              </AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button onClick={retry} className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4" />
              Reintentar
            </Button>
            <Button
              variant="outline"
              onClick={() => window.open(chatwootUrl, '_blank')}
              className="flex items-center gap-2"
            >
              <ExternalLink className="h-4 w-4" />
              Abrir en nueva pestaña
            </Button>
          </div>
        </CardContent>
      </div>
    </Card>
  )
}

export function ChatwootIframe({
  url,
  width = '100%',
  height = '100%',
  title = 'Chatwoot Conversations',
  sandbox = defaultSandboxPermissions,
  allowFullscreen = true,
  onLoad,
  onError,
  className = ''
}: ChatwootIframeProps) {
  const [state, setState] = React.useState<ChatwootIframeState>({
    isLoading: true,
    hasError: false,
    isConnected: false
  })

  const iframeRef = React.useRef<HTMLIFrameElement>(null)
  const timeoutRef = React.useRef<NodeJS.Timeout>()

  const handleLoad = React.useCallback(() => {
    setState(prev => ({
      ...prev,
      isLoading: false,
      hasError: false,
      isConnected: true
    }))

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
    }

    onLoad?.()
  }, [onLoad])

  const handleError = React.useCallback((error: Error) => {
    setState(prev => ({
      ...prev,
      isLoading: false,
      hasError: true,
      error,
      isConnected: false
    }))

    onError?.(error)
  }, [onError])

  const retry = React.useCallback(() => {
    setState({
      isLoading: true,
      hasError: false,
      isConnected: false
    })

    // Force iframe reload
    if (iframeRef.current) {
      iframeRef.current.src = url
    }

    // Set a timeout for loading
    timeoutRef.current = setTimeout(() => {
      handleError(new Error('Timeout: El iframe no se cargó en el tiempo esperado'))
    }, 30000) // 30 seconds timeout
  }, [url, handleError])

  // Set up loading timeout on mount
  React.useEffect(() => {
    timeoutRef.current = setTimeout(() => {
      if (state.isLoading) {
        handleError(new Error('Timeout: El iframe no se cargó en el tiempo esperado'))
      }
    }, 30000)

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [state.isLoading, handleError])

  // Handle iframe errors
  const handleIframeError = React.useCallback(() => {
    handleError(new Error('Error al cargar el contenido de Chatwoot'))
  }, [handleError])

  if (state.hasError) {
    return (
      <ErrorFallback
        error={state.error!}
        retry={retry}
        chatwootUrl={url}
      />
    )
  }

  return (
    <div className={`relative w-full h-full min-h-[600px] ${className}`}>
      {state.isLoading && (
        <div className="absolute inset-0 z-10 bg-background">
          <IframeSkeleton />
        </div>
      )}

      <iframe
        ref={iframeRef}
        src={url}
        title={title}
        width={width}
        height={height}
        sandbox={sandbox.join(' ')}
        allow={allowFullscreen ? 'fullscreen' : undefined}
        onLoad={handleLoad}
        onError={handleIframeError}
        className={`w-full h-full border-0 ${state.isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-300`}
        style={{
          minHeight: '600px',
          aspectRatio: '16/10'
        }}
      />
    </div>
  )
}

// Utility hook for iframe communication
export function useChatwootCommunication(config: ChatwootConfig) {
  const [messages, setMessages] = React.useState<MessageEvent[]>([])

  React.useEffect(() => {
    if (!config.enablePostMessage) return

    const handleMessage = (event: MessageEvent) => {
      // Validate origin
      if (config.allowedOrigins && !config.allowedOrigins.includes(event.origin)) {
        console.warn('Rejected message from unauthorized origin:', event.origin)
        return
      }

      // Store message for future processing
      setMessages(prev => [...prev.slice(-9), event]) // Keep last 10 messages

      console.log('Received message from Chatwoot:', event.data)
    }

    window.addEventListener('message', handleMessage)

    return () => {
      window.removeEventListener('message', handleMessage)
    }
  }, [config.enablePostMessage, config.allowedOrigins])

  const sendMessage = React.useCallback((message: any, targetOrigin = '*') => {
    if (!config.enablePostMessage) {
      console.warn('PostMessage communication is disabled')
      return
    }

    // Find iframe and send message
    const iframe = document.querySelector('iframe[title*="Chatwoot"]') as HTMLIFrameElement
    if (iframe?.contentWindow) {
      iframe.contentWindow.postMessage(message, targetOrigin)
    }
  }, [config.enablePostMessage])

  return {
    messages,
    sendMessage,
    lastMessage: messages[messages.length - 1]
  }
}