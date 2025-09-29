'use client'

import React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Save, AlertCircle, CheckCircle, Users, Shield } from 'lucide-react'
import { CreateCustomerSchema, UpdateCustomerSchema, type CreateCustomer, type UpdateCustomer, type Customer } from '@/lib/schemas/customer'
import { useCreateCustomer, useUpdateCustomer } from '@/lib/api/customers'
import { useSecureSearch } from '@/lib/hooks/use-secure-search'
import { SecurePhoneDisplay } from '@/components/shared/secure-phone-display'

interface CustomerFormProps {
  customer?: Customer
  mode: 'create' | 'edit'
  onSuccess?: (customer: Customer) => void
  onCancel?: () => void
}

export function CustomerForm({ customer, mode, onSuccess, onCancel }: CustomerFormProps) {
  const isEditing = mode === 'edit'
  const formSchema = isEditing ? UpdateCustomerSchema : CreateCustomerSchema

  const { normalizePhoneToE164, validateE164 } = useSecureSearch()

  const form = useForm<CreateCustomer | UpdateCustomer>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: customer?.name || '',
      phone_e164: customer?.phone_e164 || ''
    },
  })

  const createMutation = useCreateCustomer()
  const updateMutation = useUpdateCustomer()

  const onSubmit = async (data: CreateCustomer | UpdateCustomer) => {
    try {
      // Normalize phone number before submission
      if (data.phone_e164) {
        data.phone_e164 = normalizePhoneToE164(data.phone_e164)
      }

      let result: Customer

      if (isEditing && customer) {
        result = await updateMutation.mutateAsync({
          id: customer.id,
          data: data as Partial<UpdateCustomer>
        })
      } else {
        result = await createMutation.mutateAsync(data as CreateCustomer)
      }

      onSuccess?.(result)
    } catch (error) {
      console.error('Form submission error:', error)
    }
  }

  const watchedPhone = form.watch('phone_e164')
  const normalizedPhone = watchedPhone ? normalizePhoneToE164(watchedPhone) : ''
  const isValidPhone = normalizedPhone ? validateE164(normalizedPhone) : false

  const isSubmitting = createMutation.isPending || updateMutation.isPending

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">
            {isEditing ? 'Editar Cliente' : 'Nuevo Cliente'}
          </h2>
          <p className="text-muted-foreground">
            {isEditing ? 'Modifica los detalles del cliente' :
             'Completa la información para crear un nuevo cliente'}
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
                  <CardTitle>Información del Cliente</CardTitle>
                  <CardDescription>
                    Datos personales del cliente
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nombre del Cliente</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Ej: Juan Pérez González"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Nombre completo del cliente
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="phone_e164"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Número de Teléfono</FormLabel>
                        <FormControl>
                          <Input
                            type="tel"
                            placeholder="+57 300 123 4567"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Número de teléfono en formato internacional (E.164)
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Phone validation feedback */}
                  {watchedPhone && (
                    <Alert variant={isValidPhone ? "default" : "destructive"}>
                      <div className="flex items-center gap-2">
                        {isValidPhone ? (
                          <CheckCircle className="h-4 w-4" />
                        ) : (
                          <AlertCircle className="h-4 w-4" />
                        )}
                      </div>
                      <AlertDescription>
                        {isValidPhone ? (
                          <div>
                            <p>Número válido: {normalizedPhone}</p>
                            <SecurePhoneDisplay
                              phoneE164={normalizedPhone}
                              variant="badge"
                              className="mt-2"
                            />
                          </div>
                        ) : (
                          <p>Número de teléfono inválido. Use el formato +57 300 123 4567</p>
                        )}
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

              {/* PII Security Notice */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="h-5 w-5" />
                    Seguridad y Privacidad
                  </CardTitle>
                  <CardDescription>
                    Información sobre el manejo de datos personales
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Alert>
                    <Shield className="h-4 w-4" />
                    <AlertDescription>
                      <div className="space-y-2">
                        <p><strong>Protección de datos:</strong></p>
                        <ul className="text-sm space-y-1 ml-4">
                          <li>• Los números de teléfono se almacenan de forma segura</li>
                          <li>• Se genera un hash SHA256 para búsquedas seguras</li>
                          <li>• Los números se muestran parcialmente enmascarados</li>
                          <li>• Solo usuarios autorizados pueden ver los datos completos</li>
                        </ul>
                      </div>
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Guardar Cliente</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={isSubmitting || !isValidPhone}
                  >
                    <Save className="mr-2 h-4 w-4" />
                    {isEditing ? 'Actualizar Cliente' : 'Crear Cliente'}
                  </Button>

                  <Alert>
                    <Users className="h-4 w-4" />
                    <AlertDescription>
                      {isEditing
                        ? 'Los cambios se aplicarán inmediatamente'
                        : 'Se creará un nuevo registro de cliente en el sistema'}
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>

              {(createMutation.error || updateMutation.error) && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Error al guardar el cliente: {createMutation.error?.message || updateMutation.error?.message}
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