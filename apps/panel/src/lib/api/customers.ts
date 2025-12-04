'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { getAuthToken } from './auth-client'
import {
  Customer,
  CreateCustomer,
  UpdateCustomer,
  CustomersQuery,
  CustomersResponse,
  CustomerWithReservations,
  CustomersQuerySchema
} from '@/lib/schemas/customer'

// Real API client
class CustomersApiClient {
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

    const response = await fetch(`${this.baseUrl}${endpoint}`, config)

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: 'Network error' }))
      throw new Error(errorData.message || `HTTP ${response.status}`)
    }

    return response.json()
  }

  async getCustomers(query: CustomersQuery): Promise<CustomersResponse> {
    const params = new URLSearchParams()

    if (query.search) params.append('search', query.search)
    if (query.phoneHash) params.append('phone_hash', query.phoneHash)
    params.append('sortBy', query.sortBy)
    params.append('sortOrder', query.sortOrder)
    params.append('page', query.page.toString())
    params.append('limit', query.limit.toString())

    const response = await this.request(`/customers?${params.toString()}`)

    return {
      data: response.data || [],
      total: response.total || 0,
      page: response.page || 1,
      limit: response.limit || 10,
      totalPages: response.totalPages || 1
    }
  }

  async getCustomer(id: string): Promise<Customer> {
    const response = await this.request(`/customers/${id}`)
    return response.data
  }

  async getCustomerWithReservations(id: string): Promise<CustomerWithReservations> {
    const response = await this.request(`/customers/${id}/reservations`)
    return response.data
  }

  async getCustomerByPhoneHash(phoneHash: string): Promise<Customer | null> {
    try {
      const response = await this.request(`/customers/phone/${phoneHash}`)
      return response.data
    } catch (error) {
      if (error instanceof Error && error.message.includes('404')) {
        return null
      }
      throw error
    }
  }

  async createCustomer(data: CreateCustomer): Promise<Customer> {
    // Transform snake_case to camelCase for backend
    const transformedData: any = {
      name: data.name,
      phoneE164: data.phone_e164,
    }

    const response = await this.request('/customers', {
      method: 'POST',
      body: JSON.stringify(transformedData),
    })
    return response.data
  }

  async updateCustomer(id: string, data: Partial<UpdateCustomer>): Promise<Customer> {
    // Transform snake_case to camelCase for backend
    const transformedData: any = {}
    if (data.name !== undefined) transformedData.name = data.name
    if (data.phone_e164 !== undefined) transformedData.phoneE164 = data.phone_e164

    const response = await this.request(`/customers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(transformedData),
    })
    return response.data
  }

  async mergeCustomers(primaryId: string, duplicateId: string): Promise<Customer> {
    const response = await this.request(`/customers/${primaryId}/merge`, {
      method: 'POST',
      body: JSON.stringify({ duplicate_customer_id: duplicateId }),
    })
    return response.data
  }

  async generatePhoneHash(phoneE164: string): Promise<string> {
    const response = await this.request('/customers/phone-hash', {
      method: 'POST',
      body: JSON.stringify({ phone_e164: phoneE164 }),
    })
    return response.phone_hash
  }
}

const customersApi = new CustomersApiClient()

// React Query hooks
export function useCustomersApi(query: Partial<CustomersQuery> = {}) {
  const queryClient = useQueryClient()

  const validatedQuery = CustomersQuerySchema.parse(query)

  const {
    data,
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['customers', validatedQuery],
    queryFn: () => customersApi.getCustomers(validatedQuery),
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
  })

  const mergeCustomers = useMutation({
    mutationFn: ({ primaryId, duplicateId }: { primaryId: string; duplicateId: string }) =>
      customersApi.mergeCustomers(primaryId, duplicateId),
    onSuccess: (mergedCustomer) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      queryClient.setQueryData(['customer', mergedCustomer.id], mergedCustomer)
      toast.success('Clientes fusionados exitosamente')
    },
    onError: (error) => {
      toast.error('Error al fusionar clientes')
      console.error('Merge error:', error)
    }
  }).mutateAsync

  return {
    data,
    isLoading,
    error,
    refetch,
    mergeCustomers
  }
}

export function useCustomer(id: string) {
  return useQuery({
    queryKey: ['customer', id],
    queryFn: () => customersApi.getCustomer(id),
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
  })
}

export function useCustomerWithReservations(id: string) {
  return useQuery({
    queryKey: ['customer-reservations', id],
    queryFn: () => customersApi.getCustomerWithReservations(id),
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
  })
}

export function useCustomerByPhoneHash(phoneHash: string) {
  return useQuery({
    queryKey: ['customer-phone', phoneHash],
    queryFn: () => customersApi.getCustomerByPhoneHash(phoneHash),
    enabled: !!phoneHash,
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
  })
}

export function useCreateCustomer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateCustomer) => customersApi.createCustomer(data),
    onSuccess: (newCustomer) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      queryClient.setQueryData(['customer', newCustomer.id], newCustomer)
      toast.success('Cliente creado exitosamente')
    },
    onError: (error) => {
      toast.error('Error al crear el cliente')
      console.error('Create error:', error)
    }
  })
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<UpdateCustomer> }) => {
      return customersApi.updateCustomer(id, data)
    },
    onSuccess: (updatedCustomer) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      queryClient.setQueryData(['customer', updatedCustomer.id], updatedCustomer)
      queryClient.invalidateQueries({ queryKey: ['customer-reservations', updatedCustomer.id] })
      toast.success('Cliente actualizado exitosamente')
    },
    onError: (error) => {
      toast.error('Error al actualizar el cliente')
      console.error('Update error:', error)
    }
  })
}

export function useGeneratePhoneHash() {
  return useMutation({
    mutationFn: (phoneE164: string) => customersApi.generatePhoneHash(phoneE164),
    onError: (error) => {
      console.error('Generate phone hash error:', error)
    }
  })
}