'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ArrowLeft } from 'lucide-react'
import { CustomerForm } from '@/components/customers/customer-form'
import type { Customer } from '@/lib/schemas/customer'

export default function CreateCustomerPage() {
  const router = useRouter()

  const handleSuccess = (customer: Customer) => {
    router.push(`/customers/${customer.id}`)
  }

  const handleCancel = () => {
    router.back()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" onClick={() => router.back()}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Volver
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Crear Nuevo Cliente</h1>
          <p className="text-muted-foreground">
            Completa la información para crear un nuevo cliente
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          <CustomerForm
            mode="create"
            onSuccess={handleSuccess}
            onCancel={handleCancel}
          />
        </CardContent>
      </Card>
    </div>
  )
}
