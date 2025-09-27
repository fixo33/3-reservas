'use client'

import { ReservationsListPage } from '@/components/reservations/reservations-list'
import { ConditionalRender } from '@/components/auth/protected-route'

export default function ReservationsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Reservas</h1>
        <p className="text-muted-foreground">
          Gestiona y visualiza todas las reservas del sistema
        </p>
      </div>

      <ConditionalRender
        requiredPermission={{ resource: 'reservations', action: 'read' }}
        fallback={
          <div className="text-center py-8">
            <p className="text-muted-foreground">
              No tienes permisos para ver las reservas
            </p>
          </div>
        }
      >
        <ReservationsListPage />
      </ConditionalRender>
    </div>
  )
}