'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { LoginForm } from '@/components/auth/login-form'
import { DashboardLayout } from '@/components/layout/dashboard-layout'
import { ReservationDetail } from '@/components/reservations/reservation-detail'
import { Button } from '@/components/ui/button'

interface ReservationDetailPageProps {
  params: {
    id: string
  }
}

export default function ReservationDetailPage({ params }: ReservationDetailPageProps) {
  const { user, loading, initialize } = useAuthStore()
  const router = useRouter()

  useEffect(() => {
    initialize()
  }, [initialize])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <LoginForm />
  }

  const handleEdit = () => {
    // Navigate to edit form
    router.push(`/reservations/${params.id}/edit`)
  }

  const handleUpdateStatus = (newStatus: string) => {
    // Handle status update
    console.log('Updating status to:', newStatus)
  }

  return (
    <DashboardLayout>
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
        
        <ReservationDetail
          reservationId={params.id}
          onEdit={handleEdit}
          onUpdateStatus={handleUpdateStatus}
        />
      </div>
    </DashboardLayout>
  )
}