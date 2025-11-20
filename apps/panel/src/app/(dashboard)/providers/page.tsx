'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Plus, Users, Building, Palmtree } from 'lucide-react'
import Link from 'next/link'
import { ProvidersTable } from '@/components/providers/providers-table'
import { useProvidersApi } from '@/lib/api/providers'

export default function ProvidersPage() {
  // Usar limit: 1 para obtener solo los totales, no los datos completos
  const { data: allProvidersData, isLoading: isLoadingAll } = useProvidersApi({ page: 1, limit: 1 })
  const { data: accommodationData, isLoading: isLoadingAccommodation } = useProvidersApi({ page: 1, limit: 1, type: 'accommodation' })
  const { data: activityData, isLoading: isLoadingActivity } = useProvidersApi({ page: 1, limit: 1, type: 'activity' })

  const isLoading = isLoadingAll || isLoadingAccommodation || isLoadingActivity
  const totalProviders = allProvidersData?.total || 0
  const accommodationCount = accommodationData?.total || 0
  const activityCount = activityData?.total || 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Proveedores</h1>
          <p className="text-muted-foreground">
            Gestiona los proveedores de actividades y alojamientos
          </p>
        </div>
        <Button asChild>
          <Link href="/providers/create">
            <Plus className="mr-2 h-4 w-4" />
            Nuevo Proveedor
          </Link>
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Proveedores</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {isLoading ? '...' : totalProviders}
            </div>
            <p className="text-xs text-muted-foreground">
              Proveedores registrados
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Alojamientos</CardTitle>
            <Building className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {isLoading ? '...' : accommodationCount}
            </div>
            <p className="text-xs text-muted-foreground">
              Proveedores de alojamiento
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Actividades</CardTitle>
            <Palmtree className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {isLoading ? '...' : activityCount}
            </div>
            <p className="text-xs text-muted-foreground">
              Proveedores de actividades
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Providers Table */}
      <Card>
        <CardHeader>
          <CardTitle>Lista de Proveedores</CardTitle>
          <CardDescription>
            Gestiona todos los proveedores de servicios registrados en el sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProvidersTable />
        </CardContent>
      </Card>
    </div>
  )
}