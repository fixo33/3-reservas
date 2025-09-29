'use client'

import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ArrowLeft } from 'lucide-react'
import { ProviderForm } from '@/components/providers/provider-form'
import { useProvider } from '@/lib/api/providers'
import { Provider } from '@/lib/schemas/provider'

export default function EditProviderPage() {
  const params = useParams()
  const router = useRouter()
  const providerId = params.id as string

  const { data: provider, isLoading, error } = useProvider(providerId)

  const handleSuccess = (updatedProvider: Provider) => {
    router.push(`/providers/${updatedProvider.id}`)
  }

  const handleCancel = () => {
    router.back()
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={() => router.back()}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver
          </Button>
          <div className="h-8 bg-muted animate-pulse rounded w-48" />
        </div>
        <Card>
          <CardContent className="p-6">
            <div className="space-y-4">
              <div className="h-32 bg-muted animate-pulse rounded" />
              <div className="h-64 bg-muted animate-pulse rounded" />
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error || !provider) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={() => router.back()}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver
          </Button>
        </div>
        <Card>
          <CardContent className="py-8">
            <div className="text-center">
              <p className="text-destructive">
                {error ? `Error: ${error.message}` : 'Proveedor no encontrado'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" onClick={() => router.back()}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Volver
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Editar Proveedor</h1>
          <p className="text-muted-foreground">
            Modificando: {provider.name}
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          <ProviderForm
            provider={provider}
            mode="edit"
            onSuccess={handleSuccess}
            onCancel={handleCancel}
          />
        </CardContent>
      </Card>
    </div>
  )
}