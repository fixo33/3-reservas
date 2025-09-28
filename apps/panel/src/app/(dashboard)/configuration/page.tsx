'use client'

import { ExternalConfig } from '@/components/configuration/external-config'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function ConfigurationPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Configuración</h1>
        <p className="text-muted-foreground">
          Gestiona la configuración de sistemas externos y parámetros del sistema.
        </p>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Sistemas Externos</CardTitle>
            <CardDescription>
              Configura y accede a sistemas externos integrados con el panel de administración.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ExternalConfig />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}