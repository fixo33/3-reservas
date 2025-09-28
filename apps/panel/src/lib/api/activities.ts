'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Activity,
  CreateActivity,
  UpdateActivity,
  ActivitiesQuery,
  ActivitiesResponse,
  ActivitiesQuerySchema,
  ActivitiesResponseSchema,
  ActivitySchema
} from '@/lib/schemas/activity'

// Real API client
class ActivitiesApiClient {
  private baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'

  private async getAuthToken(): Promise<string | null> {
    // Get JWT token from Supabase auth or localStorage
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('supabase.auth.token')
      return token ? JSON.parse(token).access_token : null
    }
    return null
  }

  private async request(endpoint: string, options: RequestInit = {}): Promise<any> {
    const token = await this.getAuthToken()

    const config: RequestInit = {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, config)

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: 'Network error' }))
      throw new Error(errorData.message || `HTTP ${response.status}`)
    }

    return response.json()
  }

  async getActivities(query: ActivitiesQuery): Promise<ActivitiesResponse> {
    const params = new URLSearchParams()

    if (query.search) params.append('search', query.search)
    if (query.providerId) params.append('provider_id', query.providerId)
    if (query.status) params.append('status', query.status)
    params.append('sortBy', query.sortBy)
    params.append('sortOrder', query.sortOrder)
    params.append('page', query.page.toString())
    params.append('limit', query.limit.toString())

    const response = await this.request(`/activities?${params.toString()}`)

    return {
      data: response.data || [],
      total: response.total || 0,
      page: response.page || 1,
      limit: response.limit || 10,
      totalPages: response.totalPages || 1
    }
  }

  async getActivity(id: string): Promise<Activity> {
    const response = await this.request(`/activities/${id}`)
    return response.data
  }

  async createActivity(data: CreateActivity): Promise<Activity> {
    const response = await this.request('/activities', {
      method: 'POST',
      body: JSON.stringify(data),
    })
    return response.data
  }

  async updateActivity(id: string, data: Partial<UpdateActivity>): Promise<Activity> {
    const response = await this.request(`/activities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
    return response.data
  }

  async deleteActivity(id: string): Promise<void> {
    await this.request(`/activities/${id}`, {
      method: 'DELETE',
    })
  }

  async toggleActivityStatus(id: string): Promise<Activity> {
    const response = await this.request(`/activities/${id}/toggle-status`, {
      method: 'PATCH',
    })
    return response.data
  }

  async duplicateActivity(id: string): Promise<Activity> {
    const response = await this.request(`/activities/${id}/duplicate`, {
      method: 'POST',
    })
    return response.data
  }
}

const activitiesApi = new ActivitiesApiClient()

// React Query hooks
export function useActivitiesApi(query: Partial<ActivitiesQuery> = {}) {
  const queryClient = useQueryClient()

  const validatedQuery = ActivitiesQuerySchema.parse(query)

  const {
    data,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['activities', validatedQuery],
    queryFn: () => activitiesApi.getActivities(validatedQuery),
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
  })

  const toggleActivityStatus = useMutation({
    mutationFn: activitiesApi.toggleActivityStatus,
    onSuccess: (updatedActivity) => {
      queryClient.invalidateQueries({ queryKey: ['activities'] })
      queryClient.setQueryData(['activity', updatedActivity.id], updatedActivity)
      toast.success(
        `Actividad ${updatedActivity.status === 'active' ? 'activada' : 'desactivada'} exitosamente`
      )
    },
    onError: (error) => {
      toast.error('Error al cambiar el estado de la actividad')
      console.error('Toggle status error:', error)
    }
  }).mutateAsync

  const deleteActivity = useMutation({
    mutationFn: activitiesApi.deleteActivity,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['activities'] })
      toast.success('Actividad eliminada exitosamente')
    },
    onError: (error) => {
      toast.error('Error al eliminar la actividad')
      console.error('Delete error:', error)
    }
  }).mutateAsync

  const duplicateActivity = useMutation({
    mutationFn: activitiesApi.duplicateActivity,
    onSuccess: (newActivity) => {
      queryClient.invalidateQueries({ queryKey: ['activities'] })
      toast.success(`Actividad duplicada: ${newActivity.title}`)
    },
    onError: (error) => {
      toast.error('Error al duplicar la actividad')
      console.error('Duplicate error:', error)
    }
  }).mutateAsync

  return {
    data,
    isLoading,
    error,
    refetch,
    toggleActivityStatus,
    deleteActivity,
    duplicateActivity
  }
}

export function useActivity(id: string) {
  return useQuery({
    queryKey: ['activity', id],
    queryFn: () => activitiesApi.getActivity(id),
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
  })
}

export function useCreateActivity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: activitiesApi.createActivity,
    onSuccess: (newActivity) => {
      queryClient.invalidateQueries({ queryKey: ['activities'] })
      queryClient.setQueryData(['activity', newActivity.id], newActivity)
      toast.success('Actividad creada exitosamente')
    },
    onError: (error) => {
      toast.error('Error al crear la actividad')
      console.error('Create error:', error)
    }
  })
}

export function useUpdateActivity() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<UpdateActivity> }) =>
      activitiesApi.updateActivity(id, data),
    onSuccess: (updatedActivity) => {
      queryClient.invalidateQueries({ queryKey: ['activities'] })
      queryClient.setQueryData(['activity', updatedActivity.id], updatedActivity)
      toast.success('Actividad actualizada exitosamente')
    },
    onError: (error) => {
      toast.error('Error al actualizar la actividad')
      console.error('Update error:', error)
    }
  })
}