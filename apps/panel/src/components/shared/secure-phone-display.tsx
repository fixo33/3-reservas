'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Eye, EyeOff, Copy, Phone } from 'lucide-react'
import { useSecureSearch } from '@/lib/hooks/use-secure-search'
import { toast } from 'sonner'

interface SecurePhoneDisplayProps {
  phoneE164: string
  className?: string
  showCopyButton?: boolean
  showCallButton?: boolean
  variant?: 'default' | 'compact' | 'badge'
}

export function SecurePhoneDisplay({
  phoneE164,
  className = '',
  showCopyButton = false,
  showCallButton = false,
  variant = 'default'
}: SecurePhoneDisplayProps) {
  const [isRevealed, setIsRevealed] = useState(false)
  const { maskPhoneNumber } = useSecureSearch()

  const displayPhone = isRevealed ? phoneE164 : maskPhoneNumber(phoneE164)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(phoneE164)
      toast.success('Teléfono copiado al portapapeles')
    } catch (error) {
      toast.error('Error al copiar el teléfono')
    }
  }

  const handleCall = () => {
    window.open(`tel:${phoneE164}`, '_self')
  }

  const toggleReveal = () => {
    setIsRevealed(!isRevealed)
  }

  if (variant === 'badge') {
    return (
      <Badge variant="outline" className={`font-mono ${className}`}>
        {displayPhone}
        {showCopyButton && (
          <Button
            variant="ghost"
            size="sm"
            className="ml-1 h-4 w-4 p-0"
            onClick={handleCopy}
          >
            <Copy className="h-3 w-3" />
          </Button>
        )}
      </Badge>
    )
  }

  if (variant === 'compact') {
    return (
      <div className={`flex items-center gap-1 ${className}`}>
        <span className="font-mono text-sm">{displayPhone}</span>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 w-6 p-0"
          onClick={toggleReveal}
        >
          {isRevealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
        </Button>
      </div>
    )
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span className="font-mono">{displayPhone}</span>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          onClick={toggleReveal}
          title={isRevealed ? 'Ocultar número' : 'Mostrar número completo'}
        >
          {isRevealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </Button>

        {showCopyButton && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={handleCopy}
            title="Copiar número"
          >
            <Copy className="h-4 w-4" />
          </Button>
        )}

        {showCallButton && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={handleCall}
            title="Llamar"
          >
            <Phone className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  )
}