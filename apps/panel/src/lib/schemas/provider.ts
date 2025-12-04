import { z } from 'zod'

export const ProviderType = z.enum(['accommodation', 'activity'])
export type ProviderType = z.infer<typeof ProviderType>

export const ContactInfoSchema = z.object({
  phone: z.string().refine(
    val => val === '' || /^\+[1-9]\d{1,14}$/.test(val),
    'Phone must be in E.164 format'
  ),
  email: z.union([z.string().email(), z.literal('')]),
  address: z.string().optional(),
  website: z.union([z.string().url(), z.literal('')]).optional(),
  emergency_contact: z.string().optional()
})

export const PricingRuleSchema = z.object({
  base_price_cents: z.number().min(0),
  currency: z.string().length(3),
  seasonal_multipliers: z.record(z.string(), z.number()).optional(),
  group_discounts: z.array(z.object({
    min_size: z.number(),
    discount_percent: z.number().min(0).max(100)
  })).optional(),
  extra_fees: z.record(z.string(), z.number()).optional()
})

export const AvailabilityCalendarSchema = z.object({
  blocked_dates: z.array(z.string()).optional(),
  available_slots: z.record(z.string(), z.array(z.string())).optional(),
  recurring_availability: z.object({
    days_of_week: z.array(z.number().min(0).max(6)),
    time_slots: z.array(z.string())
  }).optional()
})

export const ProviderSchema = z.object({
  id: z.string(),
  name: z.string().min(1, 'Provider name is required'),
  type: ProviderType,
  contact_info: ContactInfoSchema,
  pricing_rules: PricingRuleSchema.optional(),
  availability_calendar: AvailabilityCalendarSchema.optional(),
  created_at: z.string(),
  updated_at: z.string()
})

export const CreateProviderSchema = ProviderSchema.omit({
  id: true,
  created_at: true,
  updated_at: true
})

export const UpdateProviderSchema = CreateProviderSchema.partial().extend({
  id: z.string()
})

export const ProvidersQuerySchema = z.object({
  search: z.string().optional(),
  type: ProviderType.optional(),
  sortBy: z.enum(['name', 'type', 'created_at']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(1000).default(10) // Aumentado a 1000 para permitir cargar todos los proveedores
})

export const ProvidersResponseSchema = z.object({
  data: z.array(ProviderSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  totalPages: z.number()
})

export type ContactInfo = z.infer<typeof ContactInfoSchema>
export type PricingRule = z.infer<typeof PricingRuleSchema>
export type AvailabilityCalendar = z.infer<typeof AvailabilityCalendarSchema>
export type Provider = z.infer<typeof ProviderSchema>
export type CreateProvider = z.infer<typeof CreateProviderSchema>
export type UpdateProvider = z.infer<typeof UpdateProviderSchema>
export type ProvidersQuery = z.infer<typeof ProvidersQuerySchema>
export type ProvidersResponse = z.infer<typeof ProvidersResponseSchema>