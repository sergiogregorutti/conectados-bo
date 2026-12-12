import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { z } from 'zod'
import { Input } from '@/components/ui/input'
import { FilterField } from '@/components/FilterField'
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch'
import { ChevronLeft, ChevronRight, HelpCircle, Plus, RefreshCw, X } from 'lucide-react'
import { useCancelNotification, useNotifications } from '@/hooks/useNotifications'
import { formatScheduledLabel } from '@/lib/notificationSchedule'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import type {
  AdminNotification,
  NotificationsFilterStatus,
  NotificationsFilterType,
} from '@/types/notification'

// Filtros y paginación viven en la URL: si no, al navegar al detalle de un
// envío y volver con "atrás", se pierden la página y los filtros.
// .default() (no solo .catch()) es necesario para que TanStack Router sepa,
// a nivel de tipos, que estos campos son opcionales al navegar hacia esta
// ruta (ej. <Link to="/dashboard/notifications"> sin pasar `search`);
// .catch() de más protege contra valores inválidos en la URL (ej. ?page=abc).
const notificationsSearchSchema = z.object({
  page: z.coerce.number().int().min(1).default(1).catch(1),
  status: z
    .enum(['all', 'SCHEDULED', 'SENDING', 'SENT', 'CANCELED', 'FAILED'])
    .default('all')
    .catch('all'),
  type: z
    .enum(['all', 'ANNOUNCEMENT', 'REMINDER', 'DEBATE_POST'])
    .default('all')
    .catch('all'),
  search: z.string().max(100).default('').catch(''),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).default('').catch(''),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).default('').catch(''),
})

export const Route = createFileRoute('/dashboard/notifications/')({
  validateSearch: notificationsSearchSchema,
  component: NotificationsPage,
})

const ITEMS_PER_PAGE = 20

const TYPE_LABELS: Record<string, string> = {
  ANNOUNCEMENT: 'Novedad',
  REMINDER: 'Recordatorio',
  DEBATE_POST: 'Post de debate',
}

function NotificationsPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const { page } = search
  const statusFilter: NotificationsFilterStatus = search.status
  const typeFilter: NotificationsFilterType = search.type
  const [cancelTarget, setCancelTarget] = useState<AdminNotification | null>(null)

  const { data, isLoading, refetch, isFetching } = useNotifications({
    page,
    limit: ITEMS_PER_PAGE,
    status: statusFilter,
    type: typeFilter,
    search: search.search || undefined,
    from: search.from || undefined,
    to: search.to || undefined,
  })

  const cancelMutation = useCancelNotification()

  const notifications = data?.notifications ?? []
  const pagination = data?.pagination

  const setPage = (next: number) => {
    navigate({ search: (prev) => ({ ...prev, page: next }) })
  }

  const [searchInput, setSearchInput] = useDebouncedSearch(search.search, (value) =>
    navigate({ search: (prev) => ({ ...prev, search: value, page: 1 }), replace: true }),
  )

  const onFilterChange = (patch: Partial<z.infer<typeof notificationsSearchSchema>>) => {
    navigate({ search: (prev) => ({ ...prev, ...patch, page: 1 }), replace: true })
  }

  const handleStatusChange = (v: NotificationsFilterStatus) => {
    navigate({ search: (prev) => ({ ...prev, status: v, page: 1 }), replace: true })
  }

  const handleTypeChange = (v: NotificationsFilterType) => {
    navigate({ search: (prev) => ({ ...prev, type: v, page: 1 }), replace: true })
  }

  const onConfirmCancel = () => {
    if (!cancelTarget) return
    cancelMutation.mutate(cancelTarget.id, { onSuccess: () => setCancelTarget(null) })
  }

  return (
    <div className="space-y-6">
      <div className="page-header flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Notificaciones</h1>
          <p className="text-muted-foreground">Historial de envíos a los usuarios</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
          <Button asChild>
            <Link to="/dashboard/notifications/new">
              <Plus className="mr-2 h-4 w-4" />
              Nueva notificación
            </Link>
          </Button>
        </div>
      </div>

      <div className="filter-bar flex flex-wrap items-end gap-4">
        <FilterField label="Buscar" htmlFor="f-search" className="w-full sm:w-[260px]">
          <Input
              id="f-search"
            placeholder="Buscar por título o texto"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </FilterField>
        <FilterField label="Fecha de creación">
          <div className="flex items-center gap-2">
            <Input
              type="date"
              aria-label="Fecha de creación desde"
              title="Fecha de creación desde"
              className="w-[150px]"
              value={search.from}
              max={search.to || undefined}
              onChange={(e) => onFilterChange({ from: e.target.value })}
            />
            <span className="text-sm text-muted-foreground">a</span>
            <Input
              type="date"
              aria-label="Fecha de creación hasta"
              title="Fecha de creación hasta"
              className="w-[150px]"
              value={search.to}
              min={search.from || undefined}
              onChange={(e) => onFilterChange({ to: e.target.value })}
            />
          </div>
        </FilterField>
        <FilterField label="Estado" htmlFor="f-status">
          <Select value={statusFilter} onValueChange={(v) => handleStatusChange(v as NotificationsFilterStatus)}>
            <SelectTrigger id="f-status" className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los estados</SelectItem>
              <SelectItem value="SCHEDULED">Programado</SelectItem>
              <SelectItem value="SENDING">Enviando</SelectItem>
              <SelectItem value="SENT">Enviado</SelectItem>
              <SelectItem value="CANCELED">Cancelado</SelectItem>
              <SelectItem value="FAILED">Falló</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
        <FilterField label="Tipo" htmlFor="f-type">
          <Select value={typeFilter} onValueChange={(v) => handleTypeChange(v as NotificationsFilterType)}>
            <SelectTrigger id="f-type" className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los tipos</SelectItem>
              <SelectItem value="ANNOUNCEMENT">Novedad</SelectItem>
              <SelectItem value="REMINDER">Recordatorio</SelectItem>
              <SelectItem value="DEBATE_POST">Post de debate</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Título</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Canales</TableHead>
              <TableHead className="text-right">
                <span className="inline-flex items-center justify-end gap-1">
                  Destinatarios
                  <Tooltip>
                    <TooltipTrigger>
                      <HelpCircle className="h-3 w-3 text-muted-foreground" />
                    </TooltipTrigger>
                    <TooltipContent>
                      Estimado al crear el envío (filtro de audiencia aplicado al momento de
                      enviar, puede variar)
                    </TooltipContent>
                  </Tooltip>
                </span>
              </TableHead>
              <TableHead className="text-right">
                <span className="inline-flex items-center justify-end gap-1">
                  Entregados
                  <Tooltip>
                    <TooltipTrigger>
                      <HelpCircle className="h-3 w-3 text-muted-foreground" />
                    </TooltipTrigger>
                    <TooltipContent>
                      El proveedor (Expo/web push) confirmó el envío, no que el usuario lo haya
                      visto
                    </TooltipContent>
                  </Tooltip>
                </span>
              </TableHead>
              <TableHead>Programado (ART)</TableHead>
              <TableHead className="w-[60px] text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8">
                  Cargando...
                </TableCell>
              </TableRow>
            ) : notifications.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  No hay notificaciones para mostrar
                </TableCell>
              </TableRow>
            ) : (
              notifications.map((n) => (
                <NotificationRow
                  key={n.id}
                  notification={n}
                  onCancel={() => setCancelTarget(n)}
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="page-header flex items-start justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Mostrando {(pagination.page - 1) * pagination.limit + 1} a{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} de{' '}
            {pagination.total} resultados
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page - 1)}
              disabled={page <= 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </Button>
            <span className="text-sm text-muted-foreground">
              Página {pagination.page} de {pagination.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page + 1)}
              disabled={page >= pagination.totalPages}
            >
              Siguiente
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <AlertDialog open={!!cancelTarget} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cancelar este envío?</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelTarget?.status === 'SENDING'
                ? 'Se dejará de enviar a quienes faltan. A quienes ya les llegó no se puede quitar.'
                : 'El envío programado no va a salir.'}{' '}
              Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Volver</AlertDialogCancel>
            <AlertDialogAction
              onClick={onConfirmCancel}
              disabled={cancelMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {cancelMutation.isPending ? 'Cancelando...' : 'Sí, cancelar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function NotificationRow({
  notification,
  onCancel,
}: {
  notification: AdminNotification
  onCancel: () => void
}) {
  return (
    <TableRow>
      <TableCell>
        <Link
          to="/dashboard/notifications/$notificationId"
          params={{ notificationId: notification.id }}
          className="font-medium hover:underline"
        >
          {notification.title}
        </Link>
      </TableCell>
      <TableCell>
        <Badge variant="outline">{TYPE_LABELS[notification.type] ?? notification.type}</Badge>
      </TableCell>
      <TableCell>
        <StatusBadge status={notification.status} />
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {notification.channels.join(' · ')}
      </TableCell>
      <TableCell className="text-right font-mono">{notification.recipientsCount}</TableCell>
      <TableCell className="text-right font-mono">{notification.deliveredCount}</TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {formatScheduledLabel(notification.scheduledAt, notification.createdAt)}
      </TableCell>
      <TableCell className="text-right">
        {(notification.status === 'SCHEDULED' || notification.status === 'SENDING') && (
          <Button variant="ghost" size="icon" onClick={onCancel} aria-label="Cancelar envío">
            <X className="h-4 w-4 text-destructive" />
          </Button>
        )}
      </TableCell>
    </TableRow>
  )
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'SENT') return <Badge>Enviado</Badge>
  if (status === 'SCHEDULED') return <Badge variant="outline">Programado</Badge>
  if (status === 'SENDING') return <Badge variant="outline">Enviando</Badge>
  if (status === 'CANCELED') return <Badge variant="secondary">Cancelado</Badge>
  if (status === 'FAILED') return <Badge variant="destructive">Falló</Badge>
  return <Badge variant="outline">{status}</Badge>
}

