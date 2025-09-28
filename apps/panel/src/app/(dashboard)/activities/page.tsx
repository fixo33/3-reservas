'use client'

import { ActivitiesTable } from '@/components/activities/activities-table'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Plus } from 'lucide-react'
import Link from 'next/link'

export default function ActivitiesPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Actividades</h1>
          <p className="text-muted-foreground">
            Gestiona el catálogo de actividades disponibles para reserva.
          </p>
        </div>
        <Button asChild>
          <Link href="/activities/create">
            <Plus className="mr-2 h-4 w-4" />
            Nueva Actividad
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Listado de Actividades</CardTitle>
          <CardDescription>
            Administra las actividades, proveedores, precios y disponibilidad.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ActivitiesTable />
        </CardContent>
      </Card>
    </div>
  )
}