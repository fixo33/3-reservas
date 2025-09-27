'use client'

import { useEffect } from 'react'
import { useAuthStore } from '@/stores/auth'
import { LoginForm } from '@/components/auth/login-form'
import { DashboardLayout } from '@/components/layout/dashboard-layout'
import { ReservationsTable } from '@/components/reservations/reservations-table'

export default function ReservationsPage() {
  const { user, loading, initialize } = useAuthStore()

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

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reservas</h1>
          <p className="text-muted-foreground">
            Gestiona y visualiza todas las reservas del sistema
          </p>
        </div>
        <ReservationsTable />
      </div>
    </DashboardLayout>
  )
}