'use client'

import dynamic from 'next/dynamic'
import { ConditionalRender } from '@/components/auth/protected-route'
import { Skeleton } from '@/components/ui/skeleton'

// Dynamic import with code splitting
const ReservationsListPage = dynamic(
  () => import('@/components/reservations/reservations-list').then(mod => ({ default: mod.ReservationsListPage })),
  {
    loading: () => (
      <div className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="space-y-4">
          <div className="flex gap-4">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-10 w-32" />
            <Skeleton className="h-10 w-32" />
          </div>
          <div className="border rounded-lg">
            <div className="border-b p-4">
              <Skeleton className="h-6 w-full" />
            </div>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="border-b p-4 flex gap-4">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    ssr: false
  }
)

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