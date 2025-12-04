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
    mode: 'onChange'
  })

  // Reset form when customer data loads in edit mode
  React.useEffect(() => {
    if (isEditing && customer) {
      form.reset({
        name: customer.name,
        phone_e164: customer.phone_e164
      })
    }
  }, [customer, isEditing, form])

  const createMutation = useCreateCustomer()
  const updateMutation = useUpdateCustomer()

  const onSubmit = async (data: CreateCustomer | UpdateCustomer) => {
    try {
      // Normalize phone number before submission
      const submitData = { ...data }
      let result: Customer

      if (isEditing && customer) {
        // In edit mode, only include fields that have values
        const updateData: Partial<UpdateCustomer> = {}

        if (submitData.name && submitData.name.trim()) {
          updateData.name = submitData.name
        }

        if (submitData.phone_e164 && submitData.phone_e164.trim()) {
          updateData.phone_e164 = normalizePhoneToE164(submitData.phone_e164)
        }

        result = await updateMutation.mutateAsync({
          id: customer.id,
          data: updateData
        })
      } else {
        // In create mode, normalize phone
        if (submitData.phone_e164) {
          submitData.phone_e164 = normalizePhoneToE164(submitData.phone_e164)
        }
        result = await createMutation.mutateAsync(submitData as CreateCustomer)
      }

      onSuccess?.(result)
    } catch (error) {
      console.error('Form submission error:', error)
      throw error
    }
  }

  const watchedPhone = form.watch('phone_e164')
  const normalizedPhone = watchedPhone ? normalizePhoneToE164(watchedPhone) : ''
  const isValidPhone = normalizedPhone ? validateE164(normalizedPhone) : false

  const isSubmitting = createMutation.isPending || updateMutation.isPending

  // In edit mode, allow submission if name is valid even without changing phone
  // In create mode, require valid phone
  const isSubmitDisabled = isSubmitting || (isEditing ? false : !isValidPhone)

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold truncate">
            {isEditing ? 'Editar Cliente' : 'Nuevo Cliente'}
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2">
            {isEditing ? 'Modifica los detalles del cliente' :
             'Completa la información para crear un nuevo cliente'}
          </p>
        </div>
        {onCancel && (
          <Button
            variant="outline"
            onClick={onCancel}
            className="w-full sm:w-auto"
          >
            Cancelar
          </Button>
        )}
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 sm:space-y-6">
          {/* Main Content */}
          <Card className="border">
            <CardHeader className="pb-3 sm:pb-4">
              <CardTitle className="text-base sm:text-lg">Información del Cliente</CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Datos personales del cliente
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs sm:text-sm">Nombre del Cliente</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Ej: Juan Pérez González"
                        className="text-sm"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription className="text-xs">
                      Nombre completo del cliente
                    </FormDescription>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phone_e164"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs sm:text-sm">Número de Teléfono</FormLabel>
                    <FormControl>
                      <Input
                        type="tel"
                        placeholder="+57 300 123 4567"
                        className="text-sm"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription className="text-xs">
                      Número de teléfono en formato internacional (E.164)
                    </FormDescription>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />

              {/* Phone validation feedback */}
              {watchedPhone && (
                <Alert variant={isValidPhone ? "default" : "destructive"} className="text-xs sm:text-sm">
                  <div className="flex items-center gap-2">
                    {isValidPhone ? (
                      <CheckCircle className="h-4 w-4 flex-shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    )}
                  </div>
                  <AlertDescription className="text-xs sm:text-sm">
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
          <Card className="border">
            <CardHeader className="pb-3 sm:pb-4">
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                <Shield className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
                <span>Seguridad y Privacidad</span>
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Información sobre el manejo de datos personales
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Alert className="text-xs sm:text-sm">
                <Shield className="h-4 w-4 flex-shrink-0" />
                <AlertDescription className="text-xs sm:text-sm">
                  <div className="space-y-2">
                    <p><strong>Protección de datos:</strong></p>
                    <ul className="text-xs sm:text-sm space-y-1 ml-4">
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

          {/* Action Card */}
          <Card className="border">
            <CardHeader className="pb-3 sm:pb-4">
              <CardTitle className="text-base sm:text-lg">Guardar Cliente</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button
                type="submit"
                className="w-full text-sm"
                disabled={isSubmitDisabled}
              >
                <Save className="mr-2 h-4 w-4" />
                {isEditing ? 'Actualizar Cliente' : 'Crear Cliente'}
              </Button>

              <Alert className="text-xs sm:text-sm">
                <Users className="h-4 w-4 flex-shrink-0" />
                <AlertDescription className="text-xs sm:text-sm">
                  {isEditing
                    ? 'Los cambios se aplicarán inmediatamente'
                    : 'Se creará un nuevo registro de cliente en el sistema'}
                </AlertDescription>
              </Alert>

              {(createMutation.error || updateMutation.error) && (
                <Alert variant="destructive" className="text-xs sm:text-sm">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  <AlertDescription className="text-xs sm:text-sm">
                    Error al guardar el cliente: {createMutation.error?.message || updateMutation.error?.message}
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </form>
      </Form>
    </div>
  )
}