'use client'

import React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import { Save, AlertCircle, CheckCircle, Building, Palmtree } from 'lucide-react'
import { CreateProviderSchema, UpdateProviderSchema, type CreateProvider, type UpdateProvider, type Provider, ProviderType } from '@/lib/schemas/provider'
import { useCreateProvider, useUpdateProvider } from '@/lib/api/providers'

interface ProviderFormProps {
  provider?: Provider
  mode: 'create' | 'edit'
  onSuccess?: (provider: Provider) => void
  onCancel?: () => void
}

export function ProviderForm({ provider, mode, onSuccess, onCancel }: ProviderFormProps) {
  const isEditing = mode === 'edit'
  const formSchema = isEditing ? UpdateProviderSchema : CreateProviderSchema

  const form = useForm<CreateProvider | UpdateProvider>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      ...(isEditing && provider?.id && { id: provider.id }),
      name: provider?.name || '',
      type: provider?.type || 'activity',
      contact_info: {
        phone: provider?.contact_info?.phone || '',
        email: provider?.contact_info?.email || '',
        address: provider?.contact_info?.address || '',
        website: provider?.contact_info?.website || '',
        emergency_contact: provider?.contact_info?.emergency_contact || ''
      },
      pricing_rules: provider?.pricing_rules || {
        base_price_cents: 0,
        currency: 'cop'
      }
    },
  })

  const createMutation = useCreateProvider()
  const updateMutation = useUpdateProvider()

  const onSubmit = async (data: CreateProvider | UpdateProvider) => {
    console.log('[Provider Form] Submit triggered', { isEditing, mode, providerId: provider?.id })
    console.log('[Provider Form] Form data:', data)

    try {
      let result: Provider

      if (isEditing && provider) {
        if (!provider.id) {
          console.error('[Provider Form] Provider ID is missing!')
          return
        }
        console.log('[Provider Form] Updating provider:', { id: provider.id, data })
        result = await updateMutation.mutateAsync({
          id: provider.id,
          data: data as Partial<UpdateProvider>
        })
        console.log('[Provider Form] Update successful:', result)
      } else {
        console.log('[Provider Form] Creating provider:', data)
        result = await createMutation.mutateAsync(data as CreateProvider)
        console.log('[Provider Form] Create successful:', result)
      }

      onSuccess?.(result)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Error desconocido'
      console.error('[Provider Form] Submission error:', message, error)
    }
  }

  const getTypeIcon = (type: ProviderType) => {
    return type === 'accommodation' ? (
      <Building className="h-4 w-4" />
    ) : (
      <Palmtree className="h-4 w-4" />
    )
  }

  const isSubmitting = createMutation.isPending || updateMutation.isPending

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">
            {isEditing ? 'Editar Proveedor' : 'Nuevo Proveedor'}
          </h2>
          <p className="text-muted-foreground">
            {isEditing ? 'Modifica los detalles del proveedor' :
             'Completa la información para crear un nuevo proveedor'}
          </p>
        </div>
        <div className="flex gap-2">
          {onCancel && (
            <Button variant="outline" onClick={onCancel}>
              Cancelar
            </Button>
          )}
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Información Básica</CardTitle>
                  <CardDescription>
                    Detalles principales del proveedor
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nombre del Proveedor</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Ej: Aventuras Marinas del Caribe"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Nombre de la empresa o proveedor de servicios
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tipo de Proveedor</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Seleccionar tipo" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="activity">
                              <div className="flex items-center gap-2">
                                <Palmtree className="h-4 w-4" />
                                Actividad
                              </div>
                            </SelectItem>
                            <SelectItem value="accommodation">
                              <div className="flex items-center gap-2">
                                <Building className="h-4 w-4" />
                                Alojamiento
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          Tipo de servicios que ofrece el proveedor
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Información de Contacto</CardTitle>
                  <CardDescription>
                    Datos de contacto del proveedor
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="contact_info.email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              placeholder="contacto@proveedor.com"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="contact_info.phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Teléfono</FormLabel>
                          <FormControl>
                            <Input
                              type="tel"
                              placeholder="+57 300 123 4567"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            Formato E.164: +57 para Colombia
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="contact_info.address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Dirección (Opcional)</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Dirección completa del proveedor"
                            className="min-h-[80px]"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="contact_info.website"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sitio Web (Opcional)</FormLabel>
                          <FormControl>
                            <Input
                              type="url"
                              placeholder="https://www.proveedor.com"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="contact_info.emergency_contact"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contacto de Emergencia (Opcional)</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="+57 300 987 6543"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Configuración de Precios</CardTitle>
                  <CardDescription>
                    Reglas básicas de precios (opcional)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="pricing_rules.base_price_cents"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Precio Base (COP)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              placeholder="75000"
                              {...field}
                              onChange={(e) => field.onChange(Number(e.target.value) * 100)}
                              value={field.value ? field.value / 100 : ''}
                            />
                          </FormControl>
                          <FormDescription>
                            Precio base en pesos colombianos
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="pricing_rules.currency"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Moneda</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="cop">COP (Peso Colombiano)</SelectItem>
                              <SelectItem value="usd">USD (Dólar Americano)</SelectItem>
                              <SelectItem value="eur">EUR (Euro)</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Guardar Proveedor</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={isSubmitting}
                  >
                    <Save className="mr-2 h-4 w-4" />
                    {isEditing ? 'Actualizar Proveedor' : 'Crear Proveedor'}
                  </Button>

                  {form.watch('type') && (
                    <Alert>
                      <div className="flex items-center gap-2">
                        {getTypeIcon(form.watch('type') as ProviderType)}
                        <AlertCircle className="h-4 w-4" />
                      </div>
                      <AlertDescription>
                        {form.watch('type') === 'activity'
                          ? 'Este proveedor podrá ofrecer actividades turísticas'
                          : 'Este proveedor podrá ofrecer servicios de alojamiento'}
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              {(createMutation.error || updateMutation.error) && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Error al guardar el proveedor: {createMutation.error?.message || updateMutation.error?.message}
                  </AlertDescription>
                </Alert>
              )}

              {Object.keys(form.formState.errors).length > 0 && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <div className="space-y-1">
                      <p>Errores en el formulario:</p>
                      <ul className="list-disc list-inside text-sm">
                        {Object.entries(form.formState.errors).map(([field, error]: any) => (
                          <li key={field}>
                            {field}: {error?.message || 'Campo inválido'}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </div>
        </form>
      </Form>
    </div>
  )
}