import { z } from 'zod'

export const ActivityStatus = z.enum(['active', 'inactive', 'draft'])
export type ActivityStatus = z.infer<typeof ActivityStatus>

export const ProviderSchema = z.object({
  id: z.string(),
  name: z.string(),
  contact_email: z.string().email(),
  created_at: z.string(),
  updated_at: z.string()
})

export const ActivitySchema = z.object({
  id: z.string(),
  provider_id: z.string(),
  title: z.string().min(1, 'El título es obligatorio'),
  description: z.string().optional(),
  base_price_cents: z.number().min(1, 'El precio debe ser mayor a 0'),
  currency: z.string().length(3, 'Moneda debe tener 3 caracteres'),
  capacity: z.number().min(1, 'La capacidad debe ser al menos 1'),
  duration_minutes: z.number().int().positive('Duración debe ser mayor a 0').optional(),
  location: z.string().optional(),
  status: ActivityStatus,
  created_at: z.string(),
  updated_at: z.string(),
  provider: ProviderSchema.optional()
})

export const CreateActivitySchema = ActivitySchema.omit({
  id: true,
  created_at: true,
  updated_at: true,
  provider: true
}).extend({
  status: ActivityStatus.default('draft')
})

export const UpdateActivitySchema = CreateActivitySchema.partial().extend({
  id: z.string()
})

export const ActivitiesQuerySchema = z.object({
  search: z.string().optional(),
  providerId: z.string().optional(),
  status: ActivityStatus.optional(),
  sortBy: z.enum(['title', 'provider', 'base_price_cents', 'capacity', 'status', 'created_at']).default('title'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(10)
})

export const ActivitiesResponseSchema = z.object({
  data: z.array(ActivitySchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  totalPages: z.number()
})

export type Provider = z.infer<typeof ProviderSchema>
export type Activity = z.infer<typeof ActivitySchema>
export type CreateActivity = z.infer<typeof CreateActivitySchema>
export type UpdateActivity = z.infer<typeof UpdateActivitySchema>
export type ActivitiesQuery = z.infer<typeof ActivitiesQuerySchema>
export type ActivitiesResponse = z.infer<typeof ActivitiesResponseSchema>