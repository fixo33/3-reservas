'use client'

import dynamic from 'next/dynamic'
import { ConditionalRender } from '@/components/auth/protected-route'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

// Dynamic import with code splitting
const PaymentReviewQueue = dynamic(
  () => import('@/components/payments/payment-review-queue').then(mod => ({ default: mod.PaymentReviewQueue })),
  {
    loading: () => (
      <div className="space-y-4">
        <div className="flex gap-4 items-center">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="border rounded-lg">
          <div className="border-b p-4 bg-muted/50">
            <Skeleton className="h-6 w-48" />
          </div>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="border-b p-4">
              <div className="flex gap-4 items-center">
                <Skeleton className="h-16 w-16 rounded" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-48" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-20" />
                  <Skeleton className="h-8 w-20" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
    ssr: false
  }
)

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