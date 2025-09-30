'use client'

import { useState } from 'react'
import { ActivitiesTable } from '@/components/activities/activities-table'
import { ProviderAnalytics } from '@/components/activities/provider-analytics'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Plus, List, BarChart3 } from 'lucide-react'
import Link from 'next/link'

export default function ActivitiesPage() {
  const [activeTab, setActiveTab] = useState('list')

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

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="list" className="flex items-center gap-2">
            <List className="h-4 w-4" />
            Listado
          </TabsTrigger>
          <TabsTrigger value="analytics" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Analytics por Proveedor
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="mt-6">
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
        </TabsContent>

        <TabsContent value="analytics" className="mt-6">
          <ProviderAnalytics />
        </TabsContent>
      </Tabs>
    </div>
  )
}