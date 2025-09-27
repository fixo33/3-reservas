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
  ArrowUpDown,
  ChevronDown,
  MoreHorizontal,
  Search,
  Filter,
  Calendar,
  Eye,
  Edit,
  Loader2,
  AlertCircle,
  User,
  Building2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useDebounce } from '@/lib/hooks/use-debounce'
import { useReservations } from '@/lib/api/reservations'
import { useComponentPerformance } from '@/lib/performance/monitor'
import type { Reservation, ReservationFilters, SortParams } from '@/types/reservations'

import { Button } from '@/components/ui/button'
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'

// Status and Payment status configurations
const statusConfig = {
  pending: { label: 'Pendiente', variant: 'secondary' as const },
  awaiting_payment: { label: 'Esperando Pago', variant: 'default' as const },
  payment_submitted: { label: 'Pago Enviado', variant: 'default' as const },
  payment_verifying: { label: 'Verificando Pago', variant: 'default' as const },
  confirmed: { label: 'Confirmado', variant: 'default' as const },
  cancelled: { label: 'Cancelado', variant: 'destructive' as const },
  expired: { label: 'Expirado', variant: 'destructive' as const },
}

const paymentStatusConfig = {
  pending: { label: 'Pendiente', variant: 'secondary' as const },
  paid: { label: 'Pagado', variant: 'default' as const },
  failed: { label: 'Fallido', variant: 'destructive' as const },
  refunded: { label: 'Reembolsado', variant: 'secondary' as const },
}

// Mock provider data - in real app this would come from API
const providerOptions = [
  { id: 'provider-1', name: 'Proveedor A' },
  { id: 'provider-2', name: 'Proveedor B' },
  { id: 'provider-3', name: 'Proveedor C' },
]

const ReservationsListPage = React.memo(function ReservationsListPage() {
  const router = useRouter()
  const { trackAction, trackAsyncAction } = useComponentPerformance('ReservationsListPage')

  // Filter states
  const [customerSearch, setCustomerSearch] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState<string[]>([])
  const [paymentStatusFilter, setPaymentStatusFilter] = React.useState<string[]>([])
  const [providerFilter, setProviderFilter] = React.useState('')
  const [dateFrom, setDateFrom] = React.useState('')
  const [dateTo, setDateTo] = React.useState('')

  // Table states
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: 'created_at', desc: true }
  ])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [pageIndex, setPageIndex] = React.useState(0)
  const [pageSize, setPageSize] = React.useState(20)

  // Debounce search input
  const debouncedCustomerSearch = useDebounce(customerSearch, 300)

  // Convert TanStack Table sorting to API format - memoized for performance
  const sortParams: SortParams = React.useMemo(() => {
    if (sorting.length === 0) {
      return { field: 'created_at', direction: 'desc' }
    }
    const sort = sorting[0]
    return {
      field: sort.id as SortParams['field'],
      direction: sort.desc ? 'desc' : 'asc'
    }
  }, [sorting])

  // Build filters for API - memoized for performance
  const filters: ReservationFilters = React.useMemo(() => {
    const apiFilters: ReservationFilters = {}

    if (debouncedCustomerSearch) {
      apiFilters.customer_search = debouncedCustomerSearch
    }
    if (statusFilter.length > 0) {
      apiFilters.status = statusFilter
    }
    if (paymentStatusFilter.length > 0) {
      apiFilters.payment_status = paymentStatusFilter
    }
    if (providerFilter) {
      apiFilters.provider_id = providerFilter
    }
    if (dateFrom) {
      apiFilters.date_from = dateFrom
    }
    if (dateTo) {
      apiFilters.date_to = dateTo
    }

    return apiFilters
  }, [debouncedCustomerSearch, statusFilter, paymentStatusFilter, providerFilter, dateFrom, dateTo])

  // Fetch reservations
  const {
    data: reservationsData,
    isLoading,
    isError,
    error,
    refetch,
    isFetching
  } = useReservations(
    filters,
    { page: pageIndex + 1, limit: pageSize },
    sortParams
  )

  // Table columns definition
  const columns: ColumnDef<Reservation>[] = React.useMemo(() => [
    {
      accessorKey: 'id',
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          className="h-8 px-2 text-left"
        >
          ID
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => (
        <div className="font-medium text-sm">#{(row.getValue('id') as string)?.slice(-8)}</div>
      ),
    },
    {
      accessorKey: 'customer',
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          className="h-8 px-2 text-left"
        >
          <User className="mr-2 h-4 w-4" />
          Cliente
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => {
        const customer = row.original.customer
        return (
          <div className="space-y-1">
            <div className="font-medium">
              {customer?.name || 'N/A'}
            </div>
            <div className="text-xs text-muted-foreground">
              Hash: {row.original.customer_id?.slice(-8) || 'N/A'}
            </div>
          </div>
        )
      },
    },
    {
      accessorKey: 'provider_id',
      header: () => (
        <div className="flex items-center">
          <Building2 className="mr-2 h-4 w-4" />
          Proveedor
        </div>
      ),
      cell: ({ row }) => {
        const provider = providerOptions.find(p => p.id === row.getValue('provider_id'))
        return (
          <div className="text-sm">
            {provider?.name || row.getValue('provider_id')}
          </div>
        )
      },
    },
    {
      accessorKey: 'status',
      header: 'Estado',
      cell: ({ row }) => {
        const status = row.getValue('status') as keyof typeof statusConfig
        const config = statusConfig[status]
        return (
          <Badge variant={config.variant} className="text-xs">
            {config.label}
          </Badge>
        )
      },
    },
    {
      accessorKey: 'payment.status',
      header: 'Pago',
      cell: ({ row }) => {
        const payment = row.original.payment
        if (!payment) {
          return <span className="text-xs text-muted-foreground">N/A</span>
        }
        const config = paymentStatusConfig[payment.status as keyof typeof paymentStatusConfig]
        return (
          <Badge variant={config.variant} className="text-xs">
            {config.label}
          </Badge>
        )
      },
    },
    {
      accessorKey: 'amount_cents',
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          className="h-8 px-2 text-right"
        >
          Monto
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => (
        <div className="text-right font-medium">
          €{(row.getValue('amount_cents') as number / 100).toFixed(2)}
        </div>
      ),
    },
    {
      accessorKey: 'activity_date',
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          className="h-8 px-2 text-left"
        >
          Fecha Actividad
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => (
        <div className="text-sm">
          {new Date(row.getValue('activity_date')).toLocaleDateString('es-ES')}
        </div>
      ),
    },
    {
      accessorKey: 'created_at',
      header: ({ column }) => (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
          className="h-8 px-2 text-left"
        >
          Creado
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      ),
      cell: ({ row }) => (
        <div className="text-sm text-muted-foreground">
          {new Date(row.getValue('created_at')).toLocaleDateString('es-ES')}
        </div>
      ),
    },
    {
      id: 'actions',
      enableHiding: false,
      cell: ({ row }) => {
        const reservation = row.original

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Abrir menú</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Acciones</DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => navigator.clipboard.writeText(reservation.id)}
              >
                Copiar ID
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push(`/reservations/${reservation.id}`)}>
                <Eye className="mr-2 h-4 w-4" />
                Ver detalles
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Edit className="mr-2 h-4 w-4" />
                Editar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    },
  ], [router])

  // Table configuration
  const table = useReactTable({
    data: reservationsData?.data || [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    state: {
      sorting,
      columnVisibility,
    },
    // Disable client-side sorting since we're doing server-side
    enableSorting: true,
    manualSorting: true,
  })

  // Reset page when filters change
  React.useEffect(() => {
    setPageIndex(0)
  }, [filters])

  // Handle clear filters
  const clearFilters = () => {
    setCustomerSearch('')
    setStatusFilter([])
    setPaymentStatusFilter([])
    setProviderFilter('')
    setDateFrom('')
    setDateTo('')
  }

  // Loading skeleton
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Reservas</CardTitle>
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
                <Skeleton key={i} className="h-12 w-full" />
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
          <CardTitle>Reservas</CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Error al cargar las reservas: {error?.message || 'Error desconocido'}
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                className="ml-2"
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Reintentar
              </Button>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  const totalPages = reservationsData?.pagination.totalPages || 0
  const currentPage = reservationsData?.pagination.page || 1
  const hasNext = reservationsData?.pagination.hasNext || false
  const hasPrev = reservationsData?.pagination.hasPrev || false

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            Reservas
            {isFetching && <Loader2 className="h-4 w-4 animate-spin" />}
          </CardTitle>
          <Button variant="outline" size="sm" onClick={clearFilters}>
            <RotateCcw className="h-4 w-4 mr-2" />
            Limpiar filtros
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Enhanced Filters */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Customer Search */}
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar cliente..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                className="pl-8"
              />
            </div>

            {/* Status Filter */}
            <Select
              value={statusFilter.length > 0 ? statusFilter[0] : 'all'}
              onValueChange={(value) => setStatusFilter(value === 'all' ? [] : [value])}
            >
              <SelectTrigger>
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los estados</SelectItem>
                {Object.entries(statusConfig).map(([key, config]) => (
                  <SelectItem key={key} value={key}>
                    {config.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Provider Filter */}
            <Select
              value={providerFilter || 'all'}
              onValueChange={(value) => setProviderFilter(value === 'all' ? '' : value)}
            >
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

            {/* Payment Status Filter */}
            <Select
              value={paymentStatusFilter.length > 0 ? paymentStatusFilter[0] : 'all'}
              onValueChange={(value) => setPaymentStatusFilter(value === 'all' ? [] : [value])}
            >
              <SelectTrigger>
                <SelectValue placeholder="Estado de pago" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los pagos</SelectItem>
                {Object.entries(paymentStatusConfig).map(([key, config]) => (
                  <SelectItem key={key} value={key}>
                    {config.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date Range Filters */}
          <div className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="space-y-2">
              <label className="text-sm font-medium">Fecha desde</label>
              <div className="relative">
                <Calendar className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Fecha hasta</label>
              <div className="relative">
                <Calendar className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <Filter className="mr-2 h-4 w-4" />
                  Columnas
                  <ChevronDown className="ml-2 h-4 w-4" />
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

          {/* Results Summary */}
          {reservationsData && (
            <div className="text-sm text-muted-foreground">
              Mostrando {reservationsData.pagination.limit} de {reservationsData.pagination.total} reservas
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
                        <TableHead key={header.id} className="whitespace-nowrap">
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
                      className="hover:bg-muted/50 cursor-pointer"
                      onClick={() => router.push(`/reservations/${row.original.id}`)}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} className="py-3">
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
                      No se encontraron reservas.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Enhanced Pagination */}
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
                  <span className="sr-only">Ir a la primera página</span>
                  <ChevronLeft className="h-4 w-4" />
                  <ChevronLeft className="h-4 w-4 -ml-2" />
                </Button>
                <Button
                  variant="outline"
                  className="h-8 w-8 p-0"
                  onClick={() => setPageIndex(pageIndex - 1)}
                  disabled={!hasPrev}
                >
                  <span className="sr-only">Página anterior</span>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  className="h-8 w-8 p-0"
                  onClick={() => setPageIndex(pageIndex + 1)}
                  disabled={!hasNext}
                >
                  <span className="sr-only">Página siguiente</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  className="h-8 w-8 p-0"
                  onClick={() => setPageIndex(totalPages - 1)}
                  disabled={!hasNext}
                >
                  <span className="sr-only">Ir a la última página</span>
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

export { ReservationsListPage }