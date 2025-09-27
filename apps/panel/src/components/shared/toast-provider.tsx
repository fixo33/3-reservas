'use client'

import { Toaster } from '@/components/ui/sonner'
import { toast } from 'sonner'

// Export the toast function for easy access
export { toast }

// Toast provider component
export function ToastProvider() {
  return (
    <Toaster
      position="top-right"
      expand={false}
      richColors
      closeButton
      toastOptions={{
        duration: 5000,
        style: {
          background: 'hsl(var(--background))',
          color: 'hsl(var(--foreground))',
          border: '1px solid hsl(var(--border))',
        },
      }}
    />
  )
}

// Custom toast functions with consistent styling
export const showToast = {
  success: (message: string, description?: string) => {
    toast.success(message, {
      description,
    })
  },
  
  error: (message: string, description?: string) => {
    toast.error(message, {
      description,
    })
  },
  
  warning: (message: string, description?: string) => {
    toast.warning(message, {
      description,
    })
  },
  
  info: (message: string, description?: string) => {
    toast.info(message, {
      description,
    })
  },
  
  loading: (message: string) => {
    return toast.loading(message)
  },
  
  promise: <T,>(
    promise: Promise<T>,
    {
      loading,
      success,
      error,
    }: {
      loading: string
      success: string | ((data: T) => string)
      error: string | ((error: unknown) => string)
    }
  ) => {
    return toast.promise(promise, {
      loading,
      success,
      error,
    })
  },
  
  // Custom toast for form operations
  formSuccess: (action: string, itemName: string) => {
    toast.success(`${action} exitoso`, {
      description: `${itemName} ha sido ${action.toLowerCase()} correctamente.`,
    })
  },
  
  formError: (action: string, error?: string) => {
    toast.error(`Error al ${action.toLowerCase()}`, {
      description: error || 'Se produjo un error inesperado. Inténtalo de nuevo.',
    })
  },
  
  // Custom toast for reservation operations
  reservationCreated: (reservationId: string) => {
    toast.success('Reserva creada', {
      description: `La reserva #${reservationId} ha sido creada exitosamente.`,
    })
  },
  
  reservationUpdated: (reservationId: string) => {
    toast.success('Reserva actualizada', {
      description: `La reserva #${reservationId} ha sido actualizada exitosamente.`,
    })
  },
  
  statusChanged: (itemName: string, newStatus: string) => {
    toast.success('Estado actualizado', {
      description: `${itemName} ahora está en estado "${newStatus}".`,
    })
  },
  
  // Custom toast for data operations
  dataLoaded: (itemType: string, count: number) => {
    toast.success('Datos cargados', {
      description: `Se han cargado ${count} ${itemType}(s) exitosamente.`,
    })
  },
  
  dataError: (operation: string) => {
    toast.error('Error de datos', {
      description: `No se pudo ${operation}. Por favor, inténtalo de nuevo.`,
    })
  },
  
  // Network and API errors
  networkError: () => {
    toast.error('Error de conexión', {
      description: 'No se pudo conectar con el servidor. Verifica tu conexión a internet.',
    })
  },
  
  unauthorized: () => {
    toast.error('Sesión expirada', {
      description: 'Tu sesión ha expirado. Por favor, inicia sesión nuevamente.',
    })
  },
  
  forbidden: () => {
    toast.error('Acceso denegado', {
      description: 'No tienes permisos para realizar esta acción.',
    })
  },
}

// Hook for toast notifications with automatic error handling
export function useToast() {
  const handleAsyncOperation = async <T,>(
    operation: () => Promise<T>,
    {
      loadingMessage,
      successMessage,
      errorMessage,
    }: {
      loadingMessage: string
      successMessage: string | ((data: T) => string)
      errorMessage?: string | ((error: unknown) => string)
    }
  ): Promise<T | null> => {
    const toastId = toast.loading(loadingMessage)
    
    try {
      const result = await operation()
      
      toast.dismiss(toastId)
      const message = typeof successMessage === 'function' ? successMessage(result) : successMessage
      toast.success(message)
      
      return result
    } catch (error) {
      toast.dismiss(toastId)
      
      const message = errorMessage 
        ? (typeof errorMessage === 'function' ? errorMessage(error) : errorMessage)
        : 'Se produjo un error inesperado'
      
      toast.error(message)
      
      return null
    }
  }
  
  return {
    toast: showToast,
    handleAsyncOperation,
  }
}