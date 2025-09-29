import { z } from 'zod'

export const CustomerSchema = z.object({
  id: z.string(),
  phone_e164: z.string().regex(/^\+[1-9]\d{1,14}$/, 'Phone must be in E.164 format'),
  phone_hash_sha256: z.string().min(64).max(64, 'Phone hash must be 64 characters'),
  name: z.string().min(1, 'Customer name is required'),
  created_at: z.string(),
  updated_at: z.string()
})

export const CreateCustomerSchema = CustomerSchema.omit({
  id: true,
  phone_hash_sha256: true,
  created_at: true,
  updated_at: true
})

export const UpdateCustomerSchema = z.object({
  id: z.string(),
  name: z.string().min(1, 'Customer name is required').optional(),
  phone_e164: z.string().regex(/^\+[1-9]\d{1,14}$/, 'Phone must be in E.164 format').optional()
})

export const CustomersQuerySchema = z.object({
  search: z.string().optional(),
  phoneHash: z.string().optional(),
  sortBy: z.enum(['name', 'created_at']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(10)
})

export const CustomersResponseSchema = z.object({
  data: z.array(CustomerSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  totalPages: z.number()
})

export const CustomerWithReservationsSchema = CustomerSchema.extend({
  reservations: z.array(z.object({
    id: z.string(),
    activity_title: z.string(),
    date: z.string(),
    status: z.string(),
    total_amount_cents: z.number(),
    currency: z.string()
  })).optional()
})

export type Customer = z.infer<typeof CustomerSchema>
export type CreateCustomer = z.infer<typeof CreateCustomerSchema>
export type UpdateCustomer = z.infer<typeof UpdateCustomerSchema>
export type CustomersQuery = z.infer<typeof CustomersQuerySchema>
export type CustomersResponse = z.infer<typeof CustomersResponseSchema>
export type CustomerWithReservations = z.infer<typeof CustomerWithReservationsSchema>