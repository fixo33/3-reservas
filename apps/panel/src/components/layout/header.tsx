'use client'

import { useAuth, useUserProfile } from '@/lib/auth/hooks'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { LogOut, User, Crown, UserCheck } from 'lucide-react'

export function Header() {
  const { isAuthenticated, signOut } = useAuth()
  const userProfile = useUserProfile()

  return (
    <header className="border-b bg-background px-6 py-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Panel de Reservas</h1>
          <p className="text-sm text-muted-foreground">Sistema de gestión de reservas</p>
        </div>

        {isAuthenticated && userProfile && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 text-sm">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4" />
                <span>{userProfile.firstName || userProfile.email}</span>
              </div>
              <Badge variant={userProfile.role === 'admin' ? 'default' : 'secondary'}>
                {userProfile.role === 'admin' ? (
                  <>
                    <Crown className="h-3 w-3 mr-1" />
                    Admin
                  </>
                ) : (
                  <>
                    <UserCheck className="h-3 w-3 mr-1" />
                    Agente
                  </>
                )}
              </Badge>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={signOut}
              className="flex items-center gap-2"
            >
              <LogOut className="h-4 w-4" />
              Cerrar Sesión
            </Button>
          </div>
        )}
      </div>
    </header>
  )
}