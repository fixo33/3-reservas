'use client'

import * as React from 'react'
import {
  AlertTriangle,
  CheckCircle,
  Info,
  XCircle,
  Loader2,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

type ConfirmationVariant = 'default' | 'destructive' | 'warning' | 'success' | 'info'

interface ConfirmationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmText?: string
  cancelText?: string
  variant?: ConfirmationVariant
  isLoading?: boolean
  onConfirm: () => void | Promise<void>
  onCancel?: () => void
}

const variantConfig = {
  default: {
    icon: Info,
    iconColor: 'text-blue-500',
    confirmVariant: 'default' as const,
  },
  destructive: {
    icon: XCircle,
    iconColor: 'text-red-500',
    confirmVariant: 'destructive' as const,
  },
  warning: {
    icon: AlertTriangle,
    iconColor: 'text-yellow-500',
    confirmVariant: 'default' as const,
  },
  success: {
    icon: CheckCircle,
    iconColor: 'text-green-500',
    confirmVariant: 'default' as const,
  },
  info: {
    icon: Info,
    iconColor: 'text-blue-500',
    confirmVariant: 'default' as const,
  },
}

export function ConfirmationDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  variant = 'default',
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const [isProcessing, setIsProcessing] = React.useState(false)
  const config = variantConfig[variant]
  const Icon = config.icon

  const handleConfirm = async () => {
    try {
      setIsProcessing(true)
      await onConfirm()
      onOpenChange(false)
    } catch (error) {
      console.error('Error in confirmation dialog:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleCancel = () => {
    if (onCancel) {
      onCancel()
    }
    onOpenChange(false)
  }

  const isDisabled = isLoading || isProcessing

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className={`rounded-full p-2 bg-gray-100`}>
              <Icon className={`h-6 w-6 ${config.iconColor}`} />
            </div>
            <div className="flex-1">
              <DialogTitle className="text-left">{title}</DialogTitle>
            </div>
          </div>
          <DialogDescription className="text-left mt-2">
            {description}
          </DialogDescription>
        </DialogHeader>
        
        <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={isDisabled}
            className="flex-1 sm:flex-none"
          >
            {cancelText}
          </Button>
          <Button
            variant={config.confirmVariant}
            onClick={handleConfirm}
            disabled={isDisabled}
            className="flex-1 sm:flex-none"
          >
            {isProcessing || isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Procesando...
              </>
            ) : (
              confirmText
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Hook for easier usage
export function useConfirmationDialog() {
  const [isOpen, setIsOpen] = React.useState(false)
  const [config, setConfig] = React.useState<Omit<ConfirmationDialogProps, 'open' | 'onOpenChange'>>({
    title: '',
    description: '',
    onConfirm: () => {},
  })

  const showConfirmation = React.useCallback((newConfig: Omit<ConfirmationDialogProps, 'open' | 'onOpenChange'>) => {
    setConfig(newConfig)
    setIsOpen(true)
  }, [])

  const hideConfirmation = React.useCallback(() => {
    setIsOpen(false)
  }, [])

  const ConfirmationDialogComponent = React.useCallback(() => (
    <ConfirmationDialog
      {...config}
      open={isOpen}
      onOpenChange={setIsOpen}
    />
  ), [config, isOpen])

  return {
    showConfirmation,
    hideConfirmation,
    ConfirmationDialog: ConfirmationDialogComponent,
    isOpen,
  }
}

// Specific confirmation dialogs for common actions
export function useDeleteConfirmation() {
  const { showConfirmation, ConfirmationDialog } = useConfirmationDialog()

  const showDeleteConfirmation = React.useCallback(({
    itemName,
    onConfirm,
  }: {
    itemName: string
    onConfirm: () => void | Promise<void>
  }) => {
    showConfirmation({
      title: 'Confirmar eliminación',
      description: `¿Estás seguro de que quieres eliminar "${itemName}"? Esta acción no se puede deshacer.`,
      confirmText: 'Eliminar',
      cancelText: 'Cancelar',
      variant: 'destructive',
      onConfirm,
    })
  }, [showConfirmation])

  return {
    showDeleteConfirmation,
    ConfirmationDialog,
  }
}

export function useStatusChangeConfirmation() {
  const { showConfirmation, ConfirmationDialog } = useConfirmationDialog()

  const showStatusChangeConfirmation = React.useCallback(({
    currentStatus,
    newStatus,
    itemName,
    onConfirm,
  }: {
    currentStatus: string
    newStatus: string
    itemName: string
    onConfirm: () => void | Promise<void>
  }) => {
    showConfirmation({
      title: 'Confirmar cambio de estado',
      description: `¿Quieres cambiar el estado de "${itemName}" de "${currentStatus}" a "${newStatus}"?`,
      confirmText: 'Cambiar estado',
      cancelText: 'Cancelar',
      variant: 'warning',
      onConfirm,
    })
  }, [showConfirmation])

  return {
    showStatusChangeConfirmation,
    ConfirmationDialog,
  }
}