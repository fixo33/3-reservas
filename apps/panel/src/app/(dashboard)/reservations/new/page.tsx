'use client'

import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { SimpleReservationForm } from '@/components/reservations/simple-reservation-form'
import type { SimpleReservationFormData } from '@/components/reservations/simple-reservation-form'
import { Button } from '@/components/ui/button'
import { ConditionalRender } from '@/components/auth/protected-route'

export default function NewReservationPage() {
  const router = useRouter()

  const handleSubmit = async (data: SimpleReservationFormData) => {
    console.log('Creating reservation:', data)
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 2000))
    router.push('/reservations')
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
        requiredPermission={{ resource: 'reservations', action: 'create' }}
        fallback={
          <div className="text-center py-8">
            <p className="text-muted-foreground">
              No tienes permisos para crear reservas
            </p>
          </div>
        }
      >
        <SimpleReservationForm
          mode="create"
          onSubmit={handleSubmit}
        />
      </ConditionalRender>
    </div>
  )
}