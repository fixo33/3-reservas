'use client'

import * as React from 'react'
import {
  ColumnDef,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import {
  CheckCircle,
  Clock,
  Eye,
  Download,
  Filter,
  Calendar,
  Building2,
  Euro,
  AlertCircle,
  Loader2,
  RefreshCw,
  Check,
  X,
  FileImage,
  User,
  Activity,
  Shield,
  Zap,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useNotificationIntegration } from '@/lib/hooks/use-notification-integration'
import {
  usePendingPaymentProofs,
  usePaymentProofImage,
  useUpdatePaymentProofStatus,
  useBulkUpdatePaymentProofs
} from '@/lib/api/reservations'
import type {
  PaymentProofWithReservation,
  PaymentProofFilters,
  BulkPaymentProofUpdate
} from '@/types/reservations'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
// Mock provider options - in real app this would come from API
const providerOptions = [
  { id: 'provider-1', name: 'Proveedor A' },
  { id: 'provider-2', name: 'Proveedor B' },
  { id: 'provider-3', name: 'Proveedor C' },
]

interface PaymentImageViewerProps {
  proofId: string
  proof: PaymentProofWithReservation
  onVerify: (status: 'verified' | 'rejected', reason?: string) => void
  isUpdating: boolean
}

function PaymentImageViewer({ proofId, proof, onVerify, isUpdating }: PaymentImageViewerProps) {
  const [verificationReason, setVerificationReason] = React.useState('')
  const [selectedAction, setSelectedAction] = React.useState<'verified' | 'rejected' | null>(null)

  const { data: imageUrl, isLoading: isLoadingImage } = usePaymentProofImage(proofId)

  const handleVerification = () => {
    if (selectedAction) {
      onVerify(selectedAction, verificationReason)
      setVerificationReason('')
      setSelectedAction(null)
    }
  }

  return (
    <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <FileImage className="h-5 w-5" />
          Revisión de Comprobante de Pago
        </DialogTitle>
        <DialogDescription>
          Reserva #{proof.reservation?.id.slice(-8)} - {proof.reservation ? (proof.reservation.amount_cents / 100).toLocaleString('es-ES', {
            style: 'currency',
            currency: proof.reservation.currency
          }) : '€0.00'}
        </DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Image Section */}
        <div className="space-y-4">
          <div className="aspect-video bg-muted rounded-lg flex items-center justify-center border-2 border-dashed">
            {isLoadingImage ? (
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm text-muted-foreground">Cargando imagen...</span>
              </div>
            ) : imageUrl ? (
              <img
                src={imageUrl}
                alt="Comprobante de pago"
                className="max-w-full max-h-full object-contain rounded"
              />
            ) : (
              <div className="text-center">
                <FileImage className="h-12 w-12 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">Imagen no disponible</p>
              </div>
            )}
          </div>

          {/* OCR Text */}
          {proof.ocr_text && (
            <div>
              <h4 className="font-medium mb-2 flex items-center gap-2">
                <Zap className="h-4 w-4" />
                Texto Extraído (OCR)
              </h4>
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm whitespace-pre-wrap">{proof.ocr_text}</p>
              </div>
            </div>
          )}

          {/* Download Button */}
          <Button variant="outline" className="w-full" onClick={() => window.open(imageUrl, '_blank')}>
            <Download className="h-4 w-4 mr-2" />
            Descargar Imagen Original
          </Button>
        </div>

        {/* Information and Actions Section */}
        <div className="space-y-4">
          {/* Reservation Details */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Activity className="h-4 w-4" />
                Detalles de la Reserva
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">ID Reserva</p>
                  <p className="font-medium">#{proof.reservation?.id.slice(-8) || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Estado</p>
                  <Badge variant="outline">{proof.reservation?.verification_status || 'N/A'}</Badge>
                </div>
                <div>
                  <p className="text-muted-foreground">Proveedor</p>
                  <p className="font-medium">{proof.reservation?.provider_id || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Fecha Actividad</p>
                  <p className="font-medium">
                    {proof.reservation?.activity_date ? new Date(proof.reservation.activity_date).toLocaleDateString('es-ES') : 'N/A'}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-muted-foreground">Cliente</p>
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <p className="font-medium">{proof.reservation?.customer?.name || 'N/A'}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Details */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Euro className="h-4 w-4" />
                Detalles de la Reserva
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-muted-foreground">Monto</p>
                  <p className="font-bold text-lg">
                    {proof.reservation ? (proof.reservation.amount_cents / 100).toLocaleString('es-ES', {
                      style: 'currency',
                      currency: proof.reservation.currency
                    }) : '€0.00'}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Estado Reserva</p>
                  <Badge variant="secondary">{proof.reservation?.verification_status || 'N/A'}</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Proof Information */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Información del Comprobante
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="text-sm space-y-2">
                <div>
                  <p className="text-muted-foreground">Subido</p>
                  <p className="font-medium">
                    {new Date(proof.created_at).toLocaleString('es-ES')}
                  </p>
                </div>
                {proof.file_path && (
                  <div>
                    <p className="text-muted-foreground">Archivo</p>
                    <p className="font-mono text-xs break-all">{proof.file_path}</p>
                  </div>
                )}
                {proof.ocr_text && (
                  <div>
                    <p className="text-muted-foreground">Texto OCR Detectado</p>
                    <p className="font-mono text-xs break-all">{proof.ocr_text.substring(0, 100)}...</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Verification Actions */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Acciones de Verificación</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">
                  Razón de verificación (opcional)
                </label>
                <Textarea
                  placeholder="Agregar comentarios sobre la verificación..."
                  value={verificationReason}
                  onChange={(e) => setVerificationReason(e.target.value)}
                  rows={3}
                />
              </div>

              <div className="flex gap-2">
                <Button
                  className="flex-1"
                  onClick={() => {
                    setSelectedAction('verified')
                    handleVerification()
                  }}
                  disabled={isUpdating}
                >
                  {isUpdating ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4 mr-2" />
                  )}
                  Aprobar
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={() => {
                    setSelectedAction('rejected')
                    handleVerification()
                  }}
                  disabled={isUpdating}
                >
                  {isUpdating ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <X className="h-4 w-4 mr-2" />
                  )}
                  Rechazar
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DialogContent>
  )
}

const PaymentReviewQueue = React.memo(function PaymentReviewQueue() {
  const router = useRouter()

  // Notification integration
  const {
    createUrgentPaymentReview,
    shouldTriggerUrgentNotification
  } = useNotificationIntegration()

  // Filter states
  const [providerFilter, setProviderFilter] = React.useState('all')
  const [dateFrom, setDateFrom] = React.useState('')
  const [dateTo, setDateTo] = React.useState('')
  const [amountMin, setAmountMin] = React.useState('')
  const [amountMax, setAmountMax] = React.useState('')

  // Table states
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: 'created_at', desc: true }
  ])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [pageIndex, setPageIndex] = React.useState(0)
  const [pageSize, setPageSize] = React.useState(20)
  const [selectedProofs, setSelectedProofs] = React.useState<Set<string>>(new Set())

  // Dialog states
  const [selectedProofForViewing, setSelectedProofForViewing] = React.useState<string | null>(null)
  const [bulkActionReason, setBulkActionReason] = React.useState('')

  // Build filters for API
  const filters: PaymentProofFilters = React.useMemo(() => {
    const apiFilters: PaymentProofFilters = {}

    if (providerFilter && providerFilter !== 'all') apiFilters.provider_id = providerFilter
    if (dateFrom) apiFilters.created_after = dateFrom
    if (dateTo) apiFilters.created_before = dateTo
    if (amountMin && !isNaN(Number(amountMin))) apiFilters.amount_min = Number(amountMin) * 100
    if (amountMax && !isNaN(Number(amountMax))) apiFilters.amount_max = Number(amountMax) * 100

    return apiFilters
  }, [providerFilter, dateFrom, dateTo, amountMin, amountMax])

  // API hooks
  const {
    data: proofsData,
    isLoading,
    isError,
    error,
    refetch,
    isFetching
  } = usePendingPaymentProofs(filters, { page: pageIndex + 1, limit: pageSize })

  const updateProofMutation = useUpdatePaymentProofStatus()
  const bulkUpdateMutation = useBulkUpdatePaymentProofs()

  // Auto-create urgent notifications for qualifying proofs
  React.useEffect(() => {
    if (proofsData?.data) {
      proofsData.data.forEach((proof) => {
        if (!proof.reservation) return

        const shouldTrigger = shouldTriggerUrgentNotification(
          proof.created_at,
          proof.reservation.activity_date,
          proof.reservation.amount_cents
        )

        if (shouldTrigger) {
          createUrgentPaymentReview(
            proof.id,
            proof.reservation.id,
            proof.reservation.customer?.name,
            proof.reservation.amount_cents,
            proof.reservation.currency
          )
        }
      })
    }
  }, [proofsData?.data, shouldTriggerUrgentNotification, createUrgentPaymentReview])

  // Handle individual proof verification
  const handleProofVerification = async (proofId: string, status: 'verified' | 'rejected', reason?: string) => {
    await updateProofMutation.mutateAsync({ proofId, status, reason })
    setSelectedProofForViewing(null)
  }

  // Handle bulk actions
  const handleBulkAction = async (action: 'verified' | 'rejected') => {
    if (selectedProofs.size === 0) return

    const updates: BulkPaymentProofUpdate[] = Array.from(selectedProofs).map(proofId => ({
      proofId,
      status: action,
      reason: bulkActionReason || undefined
    }))

    await bulkUpdateMutation.mutateAsync(updates)
    setSelectedProofs(new Set())
    setBulkActionReason('')
  }

  // Clear filters
  const clearFilters = () => {
    setProviderFilter('')
    setDateFrom('')
    setDateTo('')
    setAmountMin('')
    setAmountMax('')
  }

  // Table columns
  const columns: ColumnDef<PaymentProofWithReservation>[] = React.useMemo(() => [
    {
      id: 'select',
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(value) => {
            table.toggleAllPageRowsSelected(!!value)
            if (value) {
              const newSelected = new Set(selectedProofs)
              table.getRowModel().rows.forEach((row) => {
                newSelected.add(row.original.id)
              })
              setSelectedProofs(newSelected)
            } else {
              const newSelected = new Set(selectedProofs)
              table.getRowModel().rows.forEach((row) => {
                newSelected.delete(row.original.id)
              })
              setSelectedProofs(newSelected)
            }
          }}
          aria-label="Seleccionar todo"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={selectedProofs.has(row.original.id)}
          onCheckedChange={(value) => {
            const newSelected = new Set(selectedProofs)
            if (value) {
              newSelected.add(row.original.id)
            } else {
              newSelected.delete(row.original.id)
            }
            setSelectedProofs(newSelected)
          }}
          aria-label="Seleccionar fila"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: 'reservation.id',
      header: 'Reserva',
      cell: ({ row }) => {
        const reservation = row.original.reservation
        if (!reservation || !reservation.id) return <span className="text-muted-foreground">N/A</span>
        return (
          <div className="space-y-1">
            <p className="font-medium">#{reservation.id.slice(-8)}</p>
            <Badge variant="outline" className="text-xs">
              {reservation.verification_status || 'pending'}
            </Badge>
          </div>
        )
      },
    },
    {
      accessorKey: 'reservation.customer.name',
      header: 'Cliente',
      cell: ({ row }) => {
        const reservation = row.original.reservation
        if (!reservation || !reservation.customer_id) return <span className="text-muted-foreground">N/A</span>
        return (
          <div className="space-y-1">
            <p className="font-medium">{reservation.customer?.name || 'N/A'}</p>
            <p className="text-xs text-muted-foreground">
              {reservation.customer_id.slice(-8)}
            </p>
          </div>
        )
      },
    },
    {
      accessorKey: 'reservation.provider_id',
      header: 'Proveedor',
      cell: ({ row }) => {
        const reservation = row.original.reservation
        if (!reservation || !reservation.provider_id) return <span className="text-muted-foreground">N/A</span>
        const provider = providerOptions.find(p => p.id === reservation.provider_id)
        return (
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm">{provider?.name || reservation.provider_id}</span>
          </div>
        )
      },
    },
    {
      accessorKey: 'reservation.amount_cents',
      header: 'Monto',
      cell: ({ row }) => {
        const reservation = row.original.reservation
        if (!reservation || !reservation.amount_cents) return <span className="text-right text-muted-foreground">N/A</span>
        return (
          <div className="text-right font-medium">
            {(reservation.amount_cents / 100).toLocaleString('es-ES', {
              style: 'currency',
              currency: reservation.currency || 'EUR'
            })}
          </div>
        )
      },
    },
    {
      accessorKey: 'created_at',
      header: 'Subido',
      cell: ({ row }) => (
        <div className="text-sm">
          {new Date(row.original.created_at).toLocaleDateString('es-ES', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </div>
      ),
    },
    {
      accessorKey: 'verification_status',
      header: 'Estado',
      cell: ({ row }) => (
        <Badge variant="secondary" className="flex items-center gap-1 w-fit">
          {/* <Clock className="h-3 w-3" /> */}
          {row.original.verification_status}
        </Badge>
      ),
    },
    {
      id: 'actions',
      enableHiding: false,
      cell: ({ row }) => {
        const proof = row.original

        return (
          <div className="flex items-center gap-2">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <Eye className="h-4 w-4 mr-1" />
                  Revisar
                </Button>
              </DialogTrigger>
              <PaymentImageViewer
                proofId={proof.id}
                proof={proof}
                onVerify={handleProofVerification}
                isUpdating={updateProofMutation.isPending}
              />
            </Dialog>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                <DropdownMenuItem
                  onClick={() => proof.reservation && router.push(`/reservations/${proof.reservation.id}`)}
                  disabled={!proof.reservation}
                >
                  <Activity className="mr-2 h-4 w-4" />
                  Ver Reserva
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => handleProofVerification(proof.id, 'verified')}
                  disabled={updateProofMutation.isPending}
                >
                  <Check className="mr-2 h-4 w-4" />
                  Aprobar Rápido
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => handleProofVerification(proof.id, 'rejected')}
                  disabled={updateProofMutation.isPending}
                >
                  <X className="mr-2 h-4 w-4" />
                  Rechazar Rápido
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )
      },
    },
  ], [selectedProofs, updateProofMutation.isPending, router])

  // Table configuration
  const table = useReactTable({
    data: proofsData?.data || [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    state: {
      sorting,
      columnVisibility,
    },
    manualSorting: true,
    manualPagination: true,
  })

  // Loading state
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Cola de Revisión de Pagos</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex gap-4">
              <Skeleton className="h-10 flex-1" />
              <Skeleton className="h-10 w-40" />
              <Skeleton className="h-10 w-40" />
            </div>
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Error state
  if (isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Cola de Revisión de Pagos</CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Error al cargar los comprobantes: {error?.message || 'Error desconocido'}
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                className="ml-2"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Reintentar
              </Button>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  const totalPages = proofsData?.pagination.totalPages || 0
  const currentPage = proofsData?.pagination.page || 1
  const hasNext = proofsData?.pagination.hasNext || false
  const hasPrev = proofsData?.pagination.hasPrev || false

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Cola de Revisión de Pagos
              {isFetching && <Loader2 className="h-4 w-4 animate-spin" />}
            </CardTitle>
            <CardDescription>
              Comprobantes de pago pendientes de verificación manual
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={clearFilters}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Limpiar filtros
            </Button>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Actualizar
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Filters */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Select value={providerFilter} onValueChange={setProviderFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Proveedor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los proveedores</SelectItem>
                {providerOptions.map((provider) => (
                  <SelectItem key={provider.id} value={provider.id}>
                    {provider.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="relative">
              <Calendar className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="date"
                placeholder="Desde"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="pl-8"
              />
            </div>

            <div className="relative">
              <Calendar className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="date"
                placeholder="Hasta"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="pl-8"
              />
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <Filter className="mr-2 h-4 w-4" />
                  Columnas
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {table
                  .getAllColumns()
                  .filter((column) => column.getCanHide())
                  .map((column) => {
                    return (
                      <DropdownMenuCheckboxItem
                        key={column.id}
                        className="capitalize"
                        checked={column.getIsVisible()}
                        onCheckedChange={(value) =>
                          column.toggleVisibility(!!value)
                        }
                      >
                        {column.id}
                      </DropdownMenuCheckboxItem>
                    )
                  })}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Amount Range Filters */}
          <div className="flex gap-4 items-center">
            <div className="relative">
              <Euro className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="number"
                placeholder="Monto mínimo"
                value={amountMin}
                onChange={(e) => setAmountMin(e.target.value)}
                className="pl-8 w-40"
              />
            </div>
            <span className="text-muted-foreground">-</span>
            <div className="relative">
              <Euro className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="number"
                placeholder="Monto máximo"
                value={amountMax}
                onChange={(e) => setAmountMax(e.target.value)}
                className="pl-8 w-40"
              />
            </div>
          </div>

          {/* Bulk Actions */}
          {selectedProofs.size > 0 && (
            <Card>
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <p className="text-sm font-medium">
                      {selectedProofs.size} comprobante(s) seleccionado(s)
                    </p>
                    <Textarea
                      placeholder="Razón para acción masiva (opcional)"
                      value={bulkActionReason}
                      onChange={(e) => setBulkActionReason(e.target.value)}
                      className="max-w-md"
                      rows={2}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => handleBulkAction('verified')}
                      disabled={bulkUpdateMutation.isPending}
                    >
                      {bulkUpdateMutation.isPending ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4 mr-2" />
                      )}
                      Aprobar Todo
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => handleBulkAction('rejected')}
                      disabled={bulkUpdateMutation.isPending}
                    >
                      {bulkUpdateMutation.isPending ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <X className="h-4 w-4 mr-2" />
                      )}
                      Rechazar Todo
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Results Summary */}
          {proofsData && (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>
                Mostrando {proofsData.data.length} de {proofsData.pagination.total} comprobantes pendientes
              </span>
              {proofsData.pagination.total > 0 && (
                <Badge variant="secondary" className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {proofsData.pagination.total} pendientes
                </Badge>
              )}
            </div>
          )}

          {/* Table */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => {
                      return (
                        <TableHead key={header.id}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                        </TableHead>
                      )
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      data-state={row.getIsSelected() && 'selected'}
                      className="hover:bg-muted/50"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-24 text-center"
                    >
                      <div className="flex flex-col items-center gap-2">
                        <CheckCircle className="h-8 w-8 text-green-500" />
                        <p className="text-muted-foreground">
                          No hay comprobantes pendientes de revisión
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium">Filas por página</p>
              <Select
                value={`${pageSize}`}
                onValueChange={(value) => {
                  setPageSize(Number(value))
                  setPageIndex(0)
                }}
              >
                <SelectTrigger className="h-8 w-[70px]">
                  <SelectValue placeholder={pageSize} />
                </SelectTrigger>
                <SelectContent side="top">
                  {[10, 20, 30, 50].map((size) => (
                    <SelectItem key={size} value={`${size}`}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-6">
              <div className="text-sm text-muted-foreground">
                Página {currentPage} de {totalPages}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  className="h-8 w-8 p-0"
                  onClick={() => setPageIndex(0)}
                  disabled={!hasPrev}
                >
                  <ChevronLeft className="h-4 w-4" />
                  <ChevronLeft className="h-4 w-4 -ml-2" />
                </Button>
                <Button
                  variant="outline"
                  className="h-8 w-8 p-0"
                  onClick={() => setPageIndex(pageIndex - 1)}
                  disabled={!hasPrev}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  className="h-8 w-8 p-0"
                  onClick={() => setPageIndex(pageIndex + 1)}
                  disabled={!hasNext}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  className="h-8 w-8 p-0"
                  onClick={() => setPageIndex(totalPages - 1)}
                  disabled={!hasNext}
                >
                  <ChevronRight className="h-4 w-4" />
                  <ChevronRight className="h-4 w-4 -ml-2" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
})

export { PaymentReviewQueue }