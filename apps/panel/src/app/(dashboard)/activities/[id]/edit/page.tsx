'use client'

import React from 'react'
import { notFound, useRouter } from 'next/navigation'
import { ActivityForm } from '@/components/activities/activity-form'
import { useActivity } from '@/lib/api/activities'

interface EditActivityPageProps {
  params: Promise<{ id: string }>
}

export default function EditActivityPage({ params }: EditActivityPageProps) {
  const { id } = React.use(params)
  const router = useRouter()
  const { data: activity, isLoading, error } = useActivity(id)

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-muted rounded w-1/3 mb-2"></div>
          <div className="h-4 bg-muted rounded w-1/2 mb-6"></div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div className="h-64 bg-muted rounded"></div>
              <div className="h-48 bg-muted rounded"></div>
            </div>
            <div className="h-96 bg-muted rounded"></div>
          </div>
        </div>
      </div>
    )
  }

  if (error || !activity) {
    notFound()
  }

  const handleSuccess = () => {
    router.push(`/activities/${id}`)
  }

  const handleCancel = () => {
    router.back()
  }

  return (
    <ActivityForm
      activity={activity}
      mode="edit"
      onSuccess={handleSuccess}
      onCancel={handleCancel}
    />
  )
}