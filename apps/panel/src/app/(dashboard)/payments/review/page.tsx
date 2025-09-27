'use client'

import { PaymentReviewQueue } from '@/components/payments/payment-review-queue'
import { ConditionalRender } from '@/components/auth/protected-route'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default function PaymentReviewPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Revisión de Pagos</h1>
        <p className="text-muted-foreground">
          Revisa y verifica las pruebas de pago enviadas por los clientes
        </p>
      </div>

      <ConditionalRender
        requiredPermission={{ resource: 'payments', action: 'review' }}
        fallback={
          <Card>
            <CardHeader>
              <CardTitle>Acceso Denegado</CardTitle>
              <CardDescription>
                No tienes permisos para revisar pruebas de pago
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Contacta con un administrador para obtener los permisos necesarios.
              </p>
            </CardContent>
          </Card>
        }
      >
        <PaymentReviewQueue />
      </ConditionalRender>
    </div>
  )
}