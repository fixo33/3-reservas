'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getAuthToken } from './auth-client'
import {
  Provider,
  CreateProvider,
  UpdateProvider,
  ProvidersQuery,
  ProvidersResponse,
  ProvidersQuerySchema
} from '@/lib/schemas/provider'

// Real API client
class ProvidersApiClient {
  private baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'

  private async request(endpoint: string, options: RequestInit = {}): Promise<any> {
    const token = await getAuthToken()

    const config: RequestInit = {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
    }

    const url = `${this.baseUrl}${endpoint}`
    console.log('[ProvidersApiClient] request', { url, method: config.method || 'GET', body: config.body })

    const response = await fetch(url, config)

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: 'Network error' }))
      console.error('[ProvidersApiClient] request failed', { status: response.status, error: errorData })
      throw new Error(errorData.message || `HTTP ${response.status}`)
    }

    return response.json()
  }

  async getProviders(query: ProvidersQuery): Promise<ProvidersResponse> {
    const params = new URLSearchParams()

    if (query.search) params.append('search', query.search)
    if (query.type) params.append('type', query.type)
    params.append('sortBy', query.sortBy)
    params.append('sortOrder', query.sortOrder)
    params.append('page', query.page.toString())
    params.append('limit', query.limit.toString())

    const response = await this.request(`/providers?${params.toString()}`)

    return {
      data: response.data || [],
      total: response.total || 0,
      page: response.page || 1,
      limit: response.limit || 10,
      totalPages: response.totalPages || 1
    }
  }

  async getProvider(id: string): Promise<Provider> {
    const response = await this.request(`/providers/${id}`)
    return response.data
  }

  async createProvider(data: CreateProvider): Promise<Provider> {
    const response = await this.request('/providers', {
      method: 'POST',
      body: JSON.stringify(data),
    })
    return response.data
  }

  async updateProvider(id: string, data: Partial<UpdateProvider>): Promise<Provider> {
    console.log('[ProvidersApiClient] updateProvider called', { id, data })
    const response = await this.request(`/providers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
    console.log('[ProvidersApiClient] updateProvider response', response)
    return response.data
  }

  async deleteProvider(id: string): Promise<void> {
    await this.request(`/providers/${id}`, {
      method: 'DELETE',
    })
  }

  async checkProviderDependencies(id: string): Promise<{ hasActivities: boolean; activityCount: number }> {
    const response = await this.request(`/providers/${id}/dependencies`)
    return response.data
  }
}

const providersApi = new ProvidersApiClient()

// React Query hooks
export function useProvidersApi(query: Partial<ProvidersQuery> = {}) {
  const queryClient = useQueryClient()

  const validatedQuery = ProvidersQuerySchema.parse(query)

  const {
    data,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['providers', validatedQuery],
    queryFn: () => providersApi.getProviders(validatedQuery),
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
  })

  const deleteProvider = useMutation({
    mutationFn: async (id: string) => {
      // Check dependencies before deletion
      const dependencies = await providersApi.checkProviderDependencies(id)
      if (dependencies.hasActivities) {
        throw new Error(`No se puede eliminar el proveedor. Tiene ${dependencies.activityCount} actividades asociadas.`)
      }
      return await providersApi.deleteProvider(id)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['providers'] })
      toast.success('Proveedor eliminado exitosamente')
    },
    onError: (error) => {
      toast.error(`Error al eliminar el proveedor: ${error.message}`)
      console.error('Delete error:', error)
    }
  }).mutateAsync

  return {
    data,
    isLoading,
    error,
    refetch,
    deleteProvider
  }
}

export function useProvider(id: string) {
  return useQuery({
    queryKey: ['provider', id],
    queryFn: () => providersApi.getProvider(id),
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
  })
}

export function useCreateProvider() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateProvider) => providersApi.createProvider(data),
    onSuccess: (newProvider) => {
      queryClient.invalidateQueries({ queryKey: ['providers'] })
      queryClient.setQueryData(['provider', newProvider.id], newProvider)
      toast.success('Proveedor creado exitosamente')
    },
    onError: (error) => {
      toast.error('Error al crear el proveedor')
      console.error('Create error:', error)
    }
  })
}

export function useUpdateProvider() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<UpdateProvider> }) => {
      return providersApi.updateProvider(id, data)
    },
    onSuccess: (updatedProvider) => {
      queryClient.invalidateQueries({ queryKey: ['providers'] })
      queryClient.setQueryData(['provider', updatedProvider.id], updatedProvider)
      toast.success('Proveedor actualizado exitosamente')
    },
    onError: (error) => {
      toast.error('Error al actualizar el proveedor')
      console.error('Update error:', error)
    }
  })
}

export function useProvidersList() {
  return useQuery({
    queryKey: ['providers-list'],
    queryFn: () => providersApi.getProviders({ 
      page: 1, 
      limit: 100,
      sortBy: 'name',
      sortOrder: 'asc'
    }),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    select: (data) => data.data.map(provider => ({
      id: provider.id,
      name: provider.name,
      type: provider.type
    }))
  })
}