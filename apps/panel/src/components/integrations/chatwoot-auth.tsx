'use client'

import * as React from 'react'
import { getChatwootConfig, type ChatwootEnvironmentConfig } from '@/lib/config/chatwoot'

export interface ChatwootAuthState {
  isAuthenticated: boolean
  isLoading: boolean
  error?: string
  authMethod: 'basic' | 'oauth' | 'saml'
  user?: {
    id: string
    email: string
    name: string
  }
}

export interface ChatwootAuthContextValue extends ChatwootAuthState {
  authenticate: () => Promise<void>
  logout: () => void
  refreshAuth: () => Promise<void>
}

const ChatwootAuthContext = React.createContext<ChatwootAuthContextValue | null>(null)

export function useChatwootAuth() {
  const context = React.useContext(ChatwootAuthContext)
  if (!context) {
    throw new Error('useChatwootAuth must be used within a ChatwootAuthProvider')
  }
  return context
}

interface ChatwootAuthProviderProps {
  children: React.ReactNode
  config?: Partial<ChatwootEnvironmentConfig>
}

export function ChatwootAuthProvider({ children, config: providedConfig }: ChatwootAuthProviderProps) {
  const [state, setState] = React.useState<ChatwootAuthState>({
    isAuthenticated: false,
    isLoading: true,
    authMethod: 'basic'
  })

  const config = React.useMemo(() => {
    try {
      return { ...getChatwootConfig(), ...providedConfig }
    } catch (error) {
      console.error('Failed to load Chatwoot config:', error)
      return null
    }
  }, [providedConfig])

  const authenticate = React.useCallback(async () => {
    if (!config) {
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: 'Configuración de Chatwoot no disponible'
      }))
      return
    }

    setState(prev => ({ ...prev, isLoading: true, error: undefined }))

    try {
      switch (config.authMethod) {
        case 'basic':
          await authenticateBasic(config)
          break
        case 'oauth':
          await authenticateOAuth(config)
          break
        case 'saml':
          await authenticateSAML(config)
          break
        default:
          throw new Error(`Método de autenticación no soportado: ${config.authMethod}`)
      }

      setState(prev => ({
        ...prev,
        isAuthenticated: true,
        isLoading: false,
        authMethod: config.authMethod
      }))
    } catch (error) {
      setState(prev => ({
        ...prev,
        isAuthenticated: false,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Error de autenticación desconocido'
      }))
    }
  }, [config])

  const logout = React.useCallback(() => {
    setState({
      isAuthenticated: false,
      isLoading: false,
      authMethod: config?.authMethod || 'basic'
    })

    // Clear any stored authentication data
    if (typeof window !== 'undefined') {
      localStorage.removeItem('chatwoot_auth_token')
      sessionStorage.removeItem('chatwoot_session')
    }
  }, [config?.authMethod])

  const refreshAuth = React.useCallback(async () => {
    if (state.isAuthenticated && config) {
      await authenticate()
    }
  }, [state.isAuthenticated, config, authenticate])

  // Auto-authenticate on mount
  React.useEffect(() => {
    if (config) {
      authenticate()
    }
  }, [config, authenticate])

  const contextValue: ChatwootAuthContextValue = {
    ...state,
    authenticate,
    logout,
    refreshAuth
  }

  return (
    <ChatwootAuthContext.Provider value={contextValue}>
      {children}
    </ChatwootAuthContext.Provider>
  )
}

// Basic authentication implementation (temporary solution)
async function authenticateBasic(config: ChatwootEnvironmentConfig): Promise<void> {
  if (!config.accessToken) {
    throw new Error('Token de acceso requerido para autenticación básica')
  }

  // For basic auth, we just validate the token format and URL accessibility
  try {
    const response = await fetch(`${config.baseUrl}/api/v1/accounts/${config.accountId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      signal: AbortSignal.timeout(config.timeout),
      credentials: 'include'
    })

    if (!response.ok) {
      console.error('Chatwoot auth response:', response.status, response.statusText)
      // Si el error es 401 o 403, intenta con el token en el header
      if (response.status === 401 || response.status === 403) {
        throw new Error(`Error de autenticación: Token inválido o expirado (${response.status})`)
      }
      throw new Error(`Error de autenticación: ${response.status} ${response.statusText}`)
    }

    // Store auth info temporarily
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('chatwoot_session', JSON.stringify({
        authenticated: true,
        method: 'basic',
        timestamp: Date.now(),
        token: config.accessToken
      }))
    }
  } catch (error) {
    if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
      throw new Error('No se pudo conectar con Chatwoot. Verifica que la URL sea correcta y accesible.')
    }
    if (error instanceof Error) {
      throw error
    }
    throw new Error('Error de conexión con Chatwoot')
  }
}

// OAuth authentication implementation (future enhancement)
async function authenticateOAuth(config: ChatwootEnvironmentConfig): Promise<void> {
  throw new Error('Autenticación OAuth no implementada aún')
}

// SAML authentication implementation (future enhancement)
async function authenticateSAML(config: ChatwootEnvironmentConfig): Promise<void> {
  throw new Error('Autenticación SAML no implementada aún')
}

// Utility hook for checking auth status
export function useChatwootAuthStatus() {
  const { isAuthenticated, isLoading, error } = useChatwootAuth()
  return { isAuthenticated, isLoading, error }
}

// Utility component for conditional rendering based on auth status
interface ChatwootAuthGuardProps {
  children: React.ReactNode
  fallback?: React.ReactNode
  requireAuth?: boolean
}

export function ChatwootAuthGuard({
  children,
  fallback = null,
  requireAuth = true
}: ChatwootAuthGuardProps) {
  const { isAuthenticated, isLoading } = useChatwootAuth()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-6">
        <div className="text-muted-foreground">Verificando autenticación...</div>
      </div>
    )
  }

  if (requireAuth && !isAuthenticated) {
    return <>{fallback}</>
  }

  return <>{children}</>
}