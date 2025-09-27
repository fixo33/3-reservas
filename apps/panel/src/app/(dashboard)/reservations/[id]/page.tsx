'use client'

import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { ReservationDetail } from '@/components/reservations/reservation-detail'
import { Button } from '@/components/ui/button'
import { ConditionalRender } from '@/components/auth/protected-route'

interface ReservationDetailPageProps {
  params: {
    id: string
  }
}

export default function ReservationDetailPage({ params }: ReservationDetailPageProps) {
  const router = useRouter()

  const handleEdit = () => {
    router.push(`/reservations/${params.id}/edit`)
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
        <ReservationDetail
          reservationId={params.id}
          onEdit={handleEdit}
          onUpdateStatus={handleUpdateStatus}
        />
      </ConditionalRender>
    </div>
  )
}