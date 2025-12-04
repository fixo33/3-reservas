'use client'

import { use } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConditionalRender } from '@/components/auth/protected-route'
import { Skeleton } from '@/components/ui/skeleton'

// Dynamic import with code splitting
const EnhancedReservationDetail = dynamic(
  () => import('@/components/reservations/enhanced-reservation-detail').then(mod => ({ default: mod.EnhancedReservationDetail })),
  {
    loading: () => (
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Main info card skeleton */}
        <div className="md:col-span-2 lg:col-span-2">
          <div className="border rounded-lg p-6 space-y-4">
            <div className="space-y-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex justify-between">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-32" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Timeline skeleton */}
        <div className="space-y-4">
          <div className="border rounded-lg p-6">
            <Skeleton className="h-6 w-32 mb-4" />
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="w-6 h-6 rounded-full" />
                  <div className="space-y-1 flex-1">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    ),
    ssr: false
  }
)

interface ReservationDetailPageProps {
  params: Promise<{
    id: string
  }>
}

export default function ReservationDetailPage({ params }: ReservationDetailPageProps) {
  const router = useRouter()
  const { id } = use(params)

  const handleEdit = () => {
    router.push(`/reservations/${id}/edit`)
  }

  const handleUpdateStatus = (newStatus: string) => {
    console.log('Updating status to:', newStatus)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.back()}
          className="flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver
        </Button>
      </div>

      <ConditionalRender
        requiredPermission={{ resource: 'reservations', action: 'read' }}
        fallback={
          <div className="text-center py-8">
            <p className="text-muted-foreground">
              No tienes permisos para ver los detalles de la reserva
            </p>
          </div>
        }
      >
        <EnhancedReservationDetail
          reservationId={id}
          onEdit={handleEdit}
        />
      </ConditionalRender>
    </div>
  )
}