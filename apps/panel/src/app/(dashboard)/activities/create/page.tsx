'use client'

import { useRouter } from 'next/navigation'
import { ActivityForm } from '@/components/activities/activity-form'

export default function CreateActivityPage() {
  const router = useRouter()

  const handleSuccess = () => {
    router.push('/activities')
  }

  const handleCancel = () => {
    router.back()
  }

  return (
    <ActivityForm
      mode="create"
      onSuccess={handleSuccess}
      onCancel={handleCancel}
    />
  )
}