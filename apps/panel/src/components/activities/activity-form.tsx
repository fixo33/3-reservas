'use client'

import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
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
import { FileUpload } from '@/components/ui/file-upload'
import { Save, Copy, Eye, AlertCircle, CheckCircle, Upload, Keyboard, BarChart3, Building, Palmtree } from 'lucide-react'
import { CreateActivitySchema, UpdateActivitySchema, type CreateActivity, type UpdateActivity, type Activity, ActivityStatus } from '@/lib/schemas/activity'
import { useCreateActivity, useUpdateActivity } from '@/lib/api/activities'
import { useProvidersList } from '@/lib/api/providers'

interface ActivityFormProps {
  activity?: Activity
  mode: 'create' | 'edit' | 'duplicate'
  onSuccess?: (activity: Activity) => void
  onCancel?: () => void
}

export function ActivityForm({ activity, mode, onSuccess, onCancel }: ActivityFormProps) {
  const [isPreviewMode, setIsPreviewMode] = useState(false)
  const [isDraft, setIsDraft] = useState(false)
  const [images, setImages] = useState<string[]>(activity?.images || [])
  const [isAutoSaving, setIsAutoSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState<Date | null>(null)

  const isEditing = mode === 'edit'
  const isDuplicating = mode === 'duplicate'
  const isCreating = mode === 'create' || isDuplicating

  const formSchema = isEditing ? UpdateActivitySchema : CreateActivitySchema

  const form = useForm<CreateActivity | UpdateActivity>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      provider_id: activity?.provider_id || '',
      title: isDuplicating ? `${activity?.title} (Copia)` : activity?.title || '',
      description: activity?.description || '',
      base_price_cents: activity?.base_price_cents || 0,
      currency: activity?.currency || 'cop',
      capacity: activity?.capacity || 1,
      duration_minutes: activity?.duration_minutes,
      location: activity?.location || '',
      status: activity?.status || 'draft',
    },
  })

  const createMutation = useCreateActivity()
  const updateMutation = useUpdateActivity()

  // Fetch providers for dropdown
  const { data: providers, isLoading: isLoadingProviders, error: providersError } = useProvidersList()

  // Auto-save functionality
  React.useEffect(() => {
    if (!isEditing || !activity) return

    const subscription = form.watch((value) => {
      const timer = setTimeout(async () => {
        if (form.formState.isValid && !form.formState.isSubmitting) {
          setIsAutoSaving(true)
          try {
            // Auto-save as draft
            await updateMutation.mutateAsync({
              id: activity.id,
              data: { ...value, status: 'draft' } as Partial<UpdateActivity>
            })
            setLastSaved(new Date())
          } catch (error) {
            console.error('Auto-save failed:', error)
          } finally {
            setIsAutoSaving(false)
          }
        }
      }, 3000) // Auto-save after 3 seconds of inactivity

      return () => clearTimeout(timer)
    })

    return () => subscription.unsubscribe()
  }, [form, isEditing, activity, updateMutation])

  // Keyboard shortcuts
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey) {
        switch (event.key) {
          case 's':
            event.preventDefault()
            form.handleSubmit(onSubmit)()
            break
          case 'p':
            event.preventDefault()
            setIsPreviewMode(true)
            break
          case 'd':
            event.preventDefault()
            handleSaveAsDraft()
            break
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [form])

  const handleFileUpload = async (files: File[]): Promise<string[]> => {
    // Mock file upload - replace with actual implementation
    return new Promise((resolve) => {
      setTimeout(() => {
        const mockUrls = files.map((file, index) =>
          `https://example.com/uploads/${Date.now()}-${index}-${file.name}`
        )
        resolve(mockUrls)
      }, 2000)
    })
  }

  const onSubmit = async (data: CreateActivity | UpdateActivity) => {
    try {
      let result: Activity

      if (isEditing && activity) {
        result = await updateMutation.mutateAsync({
          id: activity.id,
          data: data as Partial<UpdateActivity>
        })
      } else {
        result = await createMutation.mutateAsync(data as CreateActivity)
      }

      onSuccess?.(result)
    } catch (error) {
      console.error('Form submission error:', error)
    }
  }

  const handleSaveAsDraft = () => {
    setIsDraft(true)
    form.setValue('status', 'draft')
    form.handleSubmit(onSubmit)()
  }

  const handlePublish = () => {
    setIsDraft(false)
    form.setValue('status', 'active')
    form.handleSubmit(onSubmit)()
  }

  const formatPrice = (priceInCents: number) => {
    const price = priceInCents / 100
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP'
    }).format(price)
  }

  const getProviderIcon = (type: string) => {
    return type === 'accommodation' ? (
      <Building className="h-4 w-4" />
    ) : (
      <Palmtree className="h-4 w-4" />
    )
  }

  const getCurrentProvider = () => {
    const providerId = form.watch('provider_id')
    return providers?.find(p => p.id === providerId)
  }

  const isSubmitting = createMutation.isPending || updateMutation.isPending

  if (isPreviewMode) {
    const formData = form.getValues()
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">Vista Previa</h2>
            <p className="text-muted-foreground">
              Revisa cómo se verá la actividad antes de guardar
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsPreviewMode(false)}>
              Editar
            </Button>
            <Button onClick={handlePublish} disabled={isSubmitting}>
              <Save className="mr-2 h-4 w-4" />
              Publicar
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="text-xl">{formData.title}</CardTitle>
                <CardDescription className="mt-2">
                  {formData.description}
                </CardDescription>
              </div>
              <Badge variant="outline">
                {formData.status === 'active' ? 'Activo' :
                 formData.status === 'draft' ? 'Borrador' : 'Inactivo'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label className="text-sm font-medium text-muted-foreground">
                  Precio Base
                </Label>
                <div className="text-lg font-semibold">
                  {formatPrice(formData.base_price_cents)}
                </div>
              </div>
              <div>
                <Label className="text-sm font-medium text-muted-foreground">
                  Capacidad
                </Label>
                <div className="text-lg font-semibold">
                  {formData.capacity} personas
                </div>
              </div>
              <div>
                <Label className="text-sm font-medium text-muted-foreground">
                  Proveedor
                </Label>
                <div className="text-lg font-semibold flex items-center gap-2">
                  {(() => {
                    const provider = providers?.find(p => p.id === formData.provider_id)
                    if (!provider) return 'No asignado'
                    return (
                      <>
                        {getProviderIcon(provider.type)}
                        {provider.name}
                      </>
                    )
                  })()}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">
            {isEditing ? 'Editar Actividad' :
             isDuplicating ? 'Duplicar Actividad' : 'Nueva Actividad'}
          </h2>
          <p className="text-muted-foreground">
            {isEditing ? 'Modifica los detalles de la actividad' :
             'Completa la información para crear una nueva actividad'}
          </p>
        </div>
        <div className="flex gap-2">
          {onCancel && (
            <Button variant="outline" onClick={onCancel}>
              Cancelar
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => setIsPreviewMode(true)}
          >
            <Eye className="mr-2 h-4 w-4" />
            Vista Previa
          </Button>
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
                    Detalles principales de la actividad
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Título de la Actividad</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Ej: Tour de Snorkel en Arrecife"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Nombre descriptivo que será visible para los clientes
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Descripción</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Describe la actividad, qué incluye, dónde se realiza..."
                            className="min-h-[100px]"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Información detallada sobre la actividad (opcional)
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Imágenes de la Actividad</CardTitle>
                  <CardDescription>
                    Añade imágenes para mostrar la actividad a los clientes
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <FileUpload
                    onUpload={handleFileUpload}
                    maxFiles={5}
                    maxSize={10}
                    value={images}
                    onChange={setImages}
                    className="w-full"
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Precio y Capacidad</CardTitle>
                  <CardDescription>
                    Configuración de precios y límites de participantes
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="base_price_cents"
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
                            Precio en pesos colombianos por persona
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="capacity"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Capacidad Máxima</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min="1"
                              placeholder="8"
                              {...field}
                              onChange={(e) => field.onChange(Number(e.target.value))}
                              value={field.value || ''}
                            />
                          </FormControl>
                          <FormDescription>
                            Número máximo de participantes
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="duration_minutes"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Duración (minutos)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min="1"
                              placeholder="120"
                              {...field}
                              onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                              value={field.value || ''}
                            />
                          </FormControl>
                          <FormDescription>
                            Duración en minutos (opcional)
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="location"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Ubicación</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Ej: Sierra Norte, Calle Principal 123"
                              {...field}
                            />
                          </FormControl>
                          <FormDescription>
                            Lugar donde se realiza la actividad (opcional)
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {form.watch('base_price_cents') > 0 && (
                    <Alert>
                      <CheckCircle className="h-4 w-4" />
                      <AlertDescription>
                        Precio configurado: {formatPrice(form.watch('base_price_cents') || 0)}
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Configuración</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="provider_id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Proveedor</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Seleccionar proveedor">
                                {field.value && getCurrentProvider() && (
                                  <div className="flex items-center gap-2">
                                    {getProviderIcon(getCurrentProvider()!.type)}
                                    <span>{getCurrentProvider()!.name}</span>
                                  </div>
                                )}
                              </SelectValue>
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                              {isLoadingProviders ? (
                                <SelectItem value="loading" disabled>
                                  Cargando proveedores...
                                </SelectItem>
                            ) : providersError ? (
                              <SelectItem value="error" disabled>
                                Error al cargar proveedores
                              </SelectItem>
                            ) : providers && providers.length > 0 ? (
                              providers.map((provider) => (
                                <SelectItem key={provider.id} value={provider.id}>
                                  <div className="flex items-center gap-2">
                                    {getProviderIcon(provider.type)}
                                    <span>{provider.name}</span>
                                    <Badge variant="outline" className="ml-auto text-xs">
                                      {provider.type === 'accommodation' ? 'Alojamiento' : 'Actividad'}
                                    </Badge>
                                  </div>
                                </SelectItem>
                                ))
                              ) : (
                                <SelectItem value="empty" disabled>
                                  No hay proveedores disponibles
                                </SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          {isLoadingProviders
                            ? 'Cargando lista de proveedores...'
                            : providers && providers.length > 0
                            ? `Empresa responsable de la actividad (${providers.length} disponibles)`
                            : 'No hay proveedores registrados. Crea uno primero.'
                          }
                        </FormDescription>
                        <FormMessage />
                        {providersError && (
                          <Alert variant="destructive" className="mt-2">
                            <AlertCircle className="h-4 w-4" />
                            <AlertDescription>
                              Error al cargar proveedores: {providersError.message}
                            </AlertDescription>
                          </Alert>
                        )}
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Estado</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="draft">Borrador</SelectItem>
                            <SelectItem value="active">Activo</SelectItem>
                            <SelectItem value="inactive">Inactivo</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          Estado de publicación de la actividad
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Separator />

                  <div className="space-y-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={handleSaveAsDraft}
                      disabled={isSubmitting}
                    >
                      <Copy className="mr-2 h-4 w-4" />
                      Guardar como Borrador
                    </Button>

                    <Button
                      type="submit"
                      className="w-full"
                      disabled={isSubmitting}
                    >
                      <Save className="mr-2 h-4 w-4" />
                      {isEditing ? 'Actualizar Actividad' : 'Crear Actividad'}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {(createMutation.error || updateMutation.error) && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Error al guardar la actividad: {createMutation.error?.message || updateMutation.error?.message}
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