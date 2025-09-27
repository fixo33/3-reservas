'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Clock, Shield, LogOut } from 'lucide-react'

interface SessionWarningProps {
  timeLeft: number // in milliseconds
  onRenew: () => Promise<boolean>
  onLogout: () => void
  isVisible: boolean
  onClose: () => void
}

export function SessionWarning({
  timeLeft,
  onRenew,
  onLogout,
  isVisible,
  onClose
}: SessionWarningProps) {
  const [countdown, setCountdown] = useState(timeLeft)
  const [isRenewing, setIsRenewing] = useState(false)
  const [renewalError, setRenewalError] = useState('')

  useEffect(() => {
    if (!isVisible) return

    setCountdown(timeLeft)
    const interval = setInterval(() => {
      setCountdown(prev => {
        const newValue = prev - 1000
        if (newValue <= 0) {
          clearInterval(interval)
          onLogout()
          return 0
        }
        return newValue
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [timeLeft, isVisible, onLogout])

  const handleRenew = async () => {
    setIsRenewing(true)
    setRenewalError('')

    try {
      const success = await onRenew()
      if (success) {
        onClose()
      } else {
        setRenewalError('Failed to renew session. Please log in again.')
      }
    } catch {
      setRenewalError('An error occurred while renewing your session.')
    } finally {
      setIsRenewing(false)
    }
  }

  const formatTime = (ms: number) => {
    const minutes = Math.floor(ms / 60000)
    const seconds = Math.floor((ms % 60000) / 1000)
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
  }

  if (!isVisible) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-orange-500" />
            <CardTitle className="text-lg">Session Expiring Soon</CardTitle>
          </div>
          <CardDescription>
            Your session will expire in <strong>{formatTime(countdown)}</strong>
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <Alert>
            <Shield className="h-4 w-4" />
            <AlertDescription>
              For your security, we automatically log you out after periods of inactivity.
              You can extend your session or log out now.
            </AlertDescription>
          </Alert>

          {renewalError && (
            <Alert variant="destructive">
              <AlertDescription>{renewalError}</AlertDescription>
            </Alert>
          )}

          <div className="flex gap-2">
            <Button
              onClick={handleRenew}
              disabled={isRenewing}
              className="flex-1"
            >
              {isRenewing ? 'Extending...' : 'Extend Session'}
            </Button>

            <Button
              variant="outline"
              onClick={onLogout}
              disabled={isRenewing}
              className="flex items-center gap-2"
            >
              <LogOut className="h-4 w-4" />
              Log Out
            </Button>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            If you don&apos;t take action, you&apos;ll be automatically logged out when the timer reaches zero.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

// Component for displaying concurrent session warning
interface ConcurrentSessionProps {
  sessionCount: number
  onTerminateOthers: () => void
  onContinue: () => void
  isVisible: boolean
}

export function ConcurrentSessionWarning({
  sessionCount,
  onTerminateOthers,
  onContinue,
  isVisible
}: ConcurrentSessionProps) {
  if (!isVisible) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-yellow-500" />
            <CardTitle className="text-lg">Multiple Sessions Detected</CardTitle>
          </div>
          <CardDescription>
            You have {sessionCount} active sessions on different devices or browsers.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <Alert>
            <AlertDescription>
              For security reasons, we recommend terminating other sessions if you&apos;re not actively using them.
            </AlertDescription>
          </Alert>

          <div className="flex gap-2">
            <Button
              onClick={onTerminateOthers}
              variant="destructive"
              className="flex-1"
            >
              Terminate Other Sessions
            </Button>

            <Button
              variant="outline"
              onClick={onContinue}
              className="flex-1"
            >
              Continue
            </Button>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            This helps protect your account from unauthorized access.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}