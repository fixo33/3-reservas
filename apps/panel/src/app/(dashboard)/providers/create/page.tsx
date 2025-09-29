'use client'

import { useRouter } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { ProviderForm } from '@/components/providers/provider-form'
import { Provider } from '@/lib/schemas/provider'

export default function CreateProviderPage() {
  const router = useRouter()

  const handleSuccess = (provider: Provider) => {
    router.push(`/providers/${provider.id}`)
  }

  const handleCancel = () => {
    router.back()
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-6">
          <ProviderForm
            mode="create"
            onSuccess={handleSuccess}
            onCancel={handleCancel}
          />
        </CardContent>
      </Card>
    </div>
  )
}