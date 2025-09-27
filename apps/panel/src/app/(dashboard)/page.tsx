'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Calendar, CreditCard, Users, TrendingUp } from 'lucide-react'
import { useUserProfile, usePermissionCheck } from '@/lib/auth/hooks'
import { ConditionalRender } from '@/components/auth/protected-route'

export default function HomePage() {
  const userProfile = useUserProfile()
  const { } = usePermissionCheck()

  return (
    <div className="max-w-7xl mx-auto w-full">
            <div className="mb-8">
              <h1 className="text-3xl font-bold">Dashboard</h1>
              <p className="text-muted-foreground">
                Bienvenido de vuelta, {userProfile?.firstName || userProfile?.email}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">
                    Total Reservas
                  </CardTitle>
                  <Calendar className="h-4 w-4 text-gray-400" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">1,234</div>
                  <p className="text-xs text-green-600 flex items-center">
                    <TrendingUp className="h-3 w-3 mr-1" />
                    +12% este mes
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">
                    Pagos Pendientes
                  </CardTitle>
                  <CreditCard className="h-4 w-4 text-gray-400" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">€2,540</div>
                  <p className="text-xs text-orange-600">
                    15 pagos por verificar
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">
                    Clientes Activos
                  </CardTitle>
                  <Users className="h-4 w-4 text-gray-400" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">573</div>
                  <p className="text-xs text-blue-600">
                    +23 nuevos esta semana
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">
                    Tasa Conversión
                  </CardTitle>
                  <TrendingUp className="h-4 w-4 text-gray-400" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">68%</div>
                  <p className="text-xs text-green-600">
                    +5% respecto al mes anterior
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Reservas Recientes</CardTitle>
                  <CardDescription>
                    Últimas reservas creadas en el sistema
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="flex items-center justify-between p-3 border rounded-lg">
                        <div>
                          <p className="font-medium">Reserva #{1000 + i}</p>
                          <p className="text-sm text-gray-600">Cliente: cliente{i}@email.com</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">€{150 + i * 25}</p>
                          <p className="text-xs text-gray-500">Hace {i + 1}h</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Estado del Sistema</CardTitle>
                  <CardDescription>
                    Monitoreo de servicios y conexiones
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span>API Backend</span>
                      <span className="flex items-center text-green-600">
                        <div className="w-2 h-2 bg-green-600 rounded-full mr-2"></div>
                        Activo
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Base de Datos</span>
                      <span className="flex items-center text-green-600">
                        <div className="w-2 h-2 bg-green-600 rounded-full mr-2"></div>
                        Conectado
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>n8n Workflows</span>
                      <span className="flex items-center text-green-600">
                        <div className="w-2 h-2 bg-green-600 rounded-full mr-2"></div>
                        Funcionando
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>WhatsApp Bot</span>
                      <span className="flex items-center text-orange-600">
                        <div className="w-2 h-2 bg-orange-600 rounded-full mr-2"></div>
                        Limitado
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
              {/* Role-based information card */}
              <ConditionalRender requiredRole="admin">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      Admin Panel
                    </CardTitle>
                    <div className="flex items-center text-blue-600">
                      <div className="w-2 h-2 bg-blue-600 rounded-full mr-2"></div>
                      Administrador
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      Acceso completo al sistema
                    </p>
                  </CardContent>
                </Card>
              </ConditionalRender>
            </div>
      </div>
  )
}
