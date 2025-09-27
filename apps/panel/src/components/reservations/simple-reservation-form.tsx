'use client'

import * as React from 'react'
import {
  Calendar,
  User,
  Phone,
  Euro,
  MapPin,
  Clock,
  Save,
  Loader2,
  AlertCircle,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'

export interface SimpleReservationFormData {
  customer_name: string
  customer_phone: string
  activity_name: string
  activity_date: string
  activity_location?: string
  amount: number
  status: 'pending' | 'awaiting_payment' | 'confirmed' | 'cancelled'
  payment_status?: 'pending' | 'paid' | 'failed'
  notes?: string
  send_confirmation: boolean
}

interface SimpleReservationFormProps {
  initialData?: Partial<SimpleReservationFormData>
  onSubmit: (data: SimpleReservationFormData) => Promise<void>
  isLoading?: boolean
  mode?: 'create' | 'edit'
}

const statusOptions = [
  { value: 'pending', label: 'Pendiente', variant: 'secondary' as const },
  { value: 'awaiting_payment', label: 'Esperando Pago', variant: 'default' as const },
  { value: 'confirmed', label: 'Confirmado', variant: 'default' as const },
  { value: 'cancelled', label: 'Cancelado', variant: 'destructive' as const },
]

const paymentStatusOptions = [
  { value: 'pending', label: 'Pendiente', variant: 'secondary' as const },
  { value: 'paid', label: 'Pagado', variant: 'default' as const },
  { value: 'failed', label: 'Fallido', variant: 'destructive' as const },
]

export function SimpleReservationForm({
  initialData = {},
  onSubmit,
  isLoading = false,
  mode = 'create',
}: SimpleReservationFormProps) {
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  
  const [formData, setFormData] = React.useState<SimpleReservationFormData>({
    customer_name: initialData.customer_name || '',
    customer_phone: initialData.customer_phone || '',
    activity_name: initialData.activity_name || '',
    activity_date: initialData.activity_date || '',
    activity_location: initialData.activity_location || '',
    amount: initialData.amount || 0,
    status: initialData.status || 'pending',
    payment_status: initialData.payment_status || 'pending',
    notes: initialData.notes || '',
    send_confirmation: initialData.send_confirmation || false,
  })

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {}
    
    if (!formData.customer_name.trim()) {
      newErrors.customer_name = 'El nombre del cliente es requerido'
    } else if (formData.customer_name.length < 2) {
      newErrors.customer_name = 'El nombre debe tener al menos 2 caracteres'
    }
    
    if (!formData.customer_phone.trim()) {
      newErrors.customer_phone = 'El teléfono es requerido'
    } else if (formData.customer_phone.length < 8) {
      newErrors.customer_phone = 'El teléfono debe tener al menos 8 dígitos'
    }
    
    if (!formData.activity_name.trim()) {
      newErrors.activity_name = 'El nombre de la actividad es requerido'
    }
    
    if (!formData.activity_date) {
      newErrors.activity_date = 'La fecha de la actividad es requerida'
    } else {
      const selectedDate = new Date(formData.activity_date)
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      if (selectedDate < today) {
        newErrors.activity_date = 'La fecha debe ser igual o posterior a hoy'
      }
    }
    
    if (formData.amount <= 0) {
      newErrors.amount = 'El monto debe ser mayor a 0'
    } else if (formData.amount > 10000) {
      newErrors.amount = 'El monto no puede exceder €10,000'
    }
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      return
    }
    
    setIsSubmitting(true)
    try {
      await onSubmit(formData)
    } catch (error) {
      console.error('Error submitting form:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleInputChange = (field: keyof SimpleReservationFormData, value: unknown) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }))
    }
  }

  const handleReset = () => {
    setFormData({
      customer_name: '',
      customer_phone: '',
      activity_name: '',
      activity_date: '',
      activity_location: '',
      amount: 0,
      status: 'pending',
      payment_status: 'pending',
      notes: '',
      send_confirmation: false,
    })
    setErrors({})
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {mode === 'create' ? (
              <>
                <Calendar className="h-5 w-5" />
                Nueva Reserva
              </>
            ) : (
              <>
                <Calendar className="h-5 w-5" />
                Editar Reserva
              </>
            )}
          </CardTitle>
          <CardDescription>
            {mode === 'create'
              ? 'Crea una nueva reserva manualmente en el sistema'
              : 'Modifica la información de la reserva existente'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Customer Information */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <User className="h-5 w-5" />
                <h3 className="text-lg font-semibold">Información del Cliente</h3>
              </div>
              
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="customer_name">Nombre del Cliente</Label>
                  <Input
                    id="customer_name"
                    placeholder="Ej: Juan Pérez"
                    value={formData.customer_name}
                    onChange={(e) => handleInputChange('customer_name', e.target.value)}
                    disabled={isSubmitting || isLoading}
                    className={errors.customer_name ? 'border-red-500' : ''}
                  />
                  {errors.customer_name && (
                    <p className="text-sm text-red-500">{errors.customer_name}</p>
                  )}
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="customer_phone">Teléfono</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="customer_phone"
                      placeholder="+34 123 456 789"
                      className={`pl-10 ${errors.customer_phone ? 'border-red-500' : ''}`}
                      value={formData.customer_phone}
                      onChange={(e) => handleInputChange('customer_phone', e.target.value)}
                      disabled={isSubmitting || isLoading}
                    />
                  </div>
                  {errors.customer_phone && (
                    <p className="text-sm text-red-500">{errors.customer_phone}</p>
                  )}
                  <p className="text-sm text-muted-foreground">
                    Formato internacional recomendado (+34 para España)
                  </p>
                </div>
              </div>
            </div>

            {/* Activity Information */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                <h3 className="text-lg font-semibold">Información de la Actividad</h3>
              </div>
              
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="activity_name">Nombre de la Actividad</Label>
                  <Input
                    id="activity_name"
                    placeholder="Ej: Tour de Buceo Nocturno"
                    value={formData.activity_name}
                    onChange={(e) => handleInputChange('activity_name', e.target.value)}
                    disabled={isSubmitting || isLoading}
                    className={errors.activity_name ? 'border-red-500' : ''}
                  />
                  {errors.activity_name && (
                    <p className="text-sm text-red-500">{errors.activity_name}</p>
                  )}
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="activity_date">Fecha de la Actividad</Label>
                  <Input
                    id="activity_date"
                    type="date"
                    value={formData.activity_date}
                    onChange={(e) => handleInputChange('activity_date', e.target.value)}
                    disabled={isSubmitting || isLoading}
                    min={new Date().toISOString().split('T')[0]}
                    className={errors.activity_date ? 'border-red-500' : ''}
                  />
                  {errors.activity_date && (
                    <p className="text-sm text-red-500">{errors.activity_date}</p>
                  )}
                </div>
              </div>
              
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="activity_location">Ubicación (Opcional)</Label>
                  <Input
                    id="activity_location"
                    placeholder="Ej: Playa del Carmen, Quintana Roo"
                    value={formData.activity_location}
                    onChange={(e) => handleInputChange('activity_location', e.target.value)}
                    disabled={isSubmitting || isLoading}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="amount">Monto</Label>
                  <div className="relative">
                    <Euro className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="amount"
                      type="number"
                      placeholder="150"
                      className={`pl-10 ${errors.amount ? 'border-red-500' : ''}`}
                      value={formData.amount || ''}
                      onChange={(e) => handleInputChange('amount', parseFloat(e.target.value) || 0)}
                      disabled={isSubmitting || isLoading}
                    />
                  </div>
                  {errors.amount && (
                    <p className="text-sm text-red-500">{errors.amount}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Status Information */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                <h3 className="text-lg font-semibold">Estado de la Reserva</h3>
              </div>
              
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Estado de la Reserva</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => handleInputChange('status', value)}
                    disabled={isSubmitting || isLoading}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona un estado" />
                    </SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <div className="flex items-center gap-2">
                            <Badge variant={option.variant} className="text-xs">
                              {option.label}
                            </Badge>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <Label>Estado del Pago</Label>
                  <Select
                    value={formData.payment_status || 'pending'}
                    onValueChange={(value) => handleInputChange('payment_status', value)}
                    disabled={isSubmitting || isLoading}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona estado del pago" />
                    </SelectTrigger>
                    <SelectContent>
                      {paymentStatusOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <div className="flex items-center gap-2">
                            <Badge variant={option.variant} className="text-xs">
                              {option.label}
                            </Badge>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Additional Information */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="notes">Notas Adicionales (Opcional)</Label>
                <Textarea
                  id="notes"
                  placeholder="Ej: Cliente solicitó equipo de buceo talla L"
                  className="min-h-[80px]"
                  value={formData.notes}
                  onChange={(e) => handleInputChange('notes', e.target.value)}
                  disabled={isSubmitting || isLoading}
                />
                <p className="text-sm text-muted-foreground">
                  Información adicional sobre la reserva o solicitudes especiales del cliente
                </p>
              </div>
              
              <div className="flex items-center space-x-3">
                <Checkbox
                  id="send_confirmation"
                  checked={formData.send_confirmation}
                  onCheckedChange={(checked) => handleInputChange('send_confirmation', checked)}
                  disabled={isSubmitting || isLoading}
                />
                <div className="space-y-1 leading-none">
                  <Label htmlFor="send_confirmation" className="cursor-pointer">
                    Enviar confirmación automática
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Enviará un mensaje de WhatsApp al cliente con los detalles de la reserva
                  </p>
                </div>
              </div>
            </div>

            {/* Status Preview */}
            <div className="rounded-lg border bg-muted/50 p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Previsualización del Estado</span>
              </div>
              <div className="flex gap-2">
                <Badge variant={statusOptions.find(s => s.value === formData.status)?.variant}>
                  Reserva: {statusOptions.find(s => s.value === formData.status)?.label}
                </Badge>
                {formData.payment_status && (
                  <Badge variant={paymentStatusOptions.find(s => s.value === formData.payment_status)?.variant}>
                    Pago: {paymentStatusOptions.find(s => s.value === formData.payment_status)?.label}
                  </Badge>
                )}
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex justify-end gap-3 pt-6">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting || isLoading}
                onClick={handleReset}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting || isLoading}>
                {isSubmitting || isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {mode === 'create' ? 'Creando...' : 'Guardando...'}
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    {mode === 'create' ? 'Crear Reserva' : 'Guardar Cambios'}
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}