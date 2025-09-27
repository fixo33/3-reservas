'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { useAuthStore } from '@/stores/auth'
import { LoginForm } from '@/components/auth/login-form'
import { DashboardLayout } from '@/components/layout/dashboard-layout'
import { SimpleReservationForm } from '@/components/reservations/simple-reservation-form'
import type { SimpleReservationFormData } from '@/components/reservations/simple-reservation-form'
import { Button } from '@/components/ui/button'

export default function NewReservationPage() {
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

  const handleSubmit = async (data: SimpleReservationFormData) => {
    // Handle form submission
    console.log('Creating reservation:', data)
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 2000))
    router.push('/reservations')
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
        
        <SimpleReservationForm
          mode="create"
          onSubmit={handleSubmit}
        />
      </div>
    </DashboardLayout>
  )
}