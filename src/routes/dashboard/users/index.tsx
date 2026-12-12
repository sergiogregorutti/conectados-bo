import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  BadgeCheck,
  Ban,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  MoreHorizontal,
  RefreshCw,
  SlidersHorizontal,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react'
import { useUsers } from '@/hooks/useUsers'
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch'
import { PROVINCES } from '@/lib/provinces'
import { getPremiumStatus } from '@/lib/premium'
import { PLATFORM_LABELS } from '@/lib/platform'
import { FilterField } from '@/components/FilterField'
import { GrantPremiumDialog } from '@/components/users/GrantPremiumDialog'
import { RevokePremiumDialog } from '@/components/users/RevokePremiumDialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { UserStatusDialog } from '@/components/users/UserStatusDialog'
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
import type {
  User,
  UserGender,
  UserPlatform,
  UserLastOnlineFilter,
  UserSortBy,
  UserSortOrder,
  UserStatusFilter,
} from '@/types/user'

const ITEMS_PER_PAGE = 20
type PremiumFilter = 'all' | 'premium' | 'free'

const DAY_REGEX = /^\d{4}-\d{2}-\d{2}$/
const ALL = 'all'

const GENDER_LABELS: Record<UserGender, string> = {
  MALE: 'Hombre',
  FEMALE: 'Mujer',
  NON_BINARY: 'No binario',
  TRANS_MALE: 'Hombre trans',
  TRANS_FEMALE: 'Mujer trans',
}

const dayParam = z.string().regex(DAY_REGEX).or(z.literal('')).default('').catch('')
const ageParam = z.coerce.number().int().min(18).max(120).optional().catch(undefined)

// Filtros y paginación viven en la URL (no en useState): si no, al navegar a
// otra pantalla (ej. el detalle de un user) y volver con el botón "atrás" del
// navegador, se pierden la página y los filtros que tenía elegidos el admin.
// .default() (no solo .catch()) es necesario para que TanStack Router sepa,
// a nivel de tipos, que estos campos son opcionales al navegar hacia esta
// ruta (ej. <Link to="/dashboard/users"> sin pasar `search`); .catch() de
// más protege además contra valores inválidos en la URL (ej. ?page=abc).
const usersSearchSchema = z.object({
  page: z.coerce.number().int().min(1).default(1).catch(1),
  search: z.string().default('').catch(''),
  premium: z.enum(['all', 'premium', 'free']).default('all').catch('all'),
  status: z.enum(['active', 'disabled', 'all']).default('all').catch('all'),
  realPerson: z.enum(['all', 'verified', 'unverified']).default('all').catch('all'),
  province: z.string().max(60).default('').catch(''),
  gender: z
    .enum([ALL, 'MALE', 'FEMALE', 'NON_BINARY', 'TRANS_MALE', 'TRANS_FEMALE'])
    .default(ALL)
    .catch(ALL),
  ageMin: ageParam,
  ageMax: ageParam,
  createdFrom: dayParam,
  createdTo: dayParam,
  lastOnline: z.enum([ALL, '24h', '7d', '30d', 'inactive30d']).default(ALL).catch(ALL),
  platform: z.enum([ALL, 'android', 'ios', 'web']).default(ALL).catch(ALL),
  sortBy: z
    .enum(['createdAt', 'premiumUntil', 'lastOnlineAt'])
    .default('createdAt')
    .catch('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc').catch('desc'),
})

export const Route = createFileRoute('/dashboard/users/')({
  validateSearch: usersSearchSchema,
  component: UsersPage,
})

function UsersPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const { page, sortBy, sortOrder } = search
  const premiumFilter: PremiumFilter = search.premium
  const statusFilter: UserStatusFilter = search.status

  // El input escribe en la URL recién cuando el admin deja de tipear: así no
  // sale un pedido por tecla. La API busca por nombre, parte del email o ID.
  const [searchInput, setSearchInput] = useDebouncedSearch(search.search, (value) =>
    navigate({ search: (prev) => ({ ...prev, search: value, page: 1 }), replace: true }),
  )

  const advancedCount = [
    search.province,
    search.gender !== ALL,
    search.ageMin !== undefined,
    search.ageMax !== undefined,
    search.createdFrom,
    search.createdTo,
    search.lastOnline !== ALL,
  ].filter(Boolean).length
  const [showAdvanced, setShowAdvanced] = useState(advancedCount > 0)
  const hasAnyFilter =
    advancedCount > 0 ||
    !!search.search ||
    search.premium !== 'all' ||
    search.status !== 'all' ||
    search.realPerson !== 'all' ||
    search.platform !== ALL

  const { data, isLoading, refetch, isFetching } = useUsers({
    page,
    limit: ITEMS_PER_PAGE,
    search: search.search || undefined,
    premium:
      premiumFilter === 'all' ? undefined : premiumFilter === 'premium',
    status: statusFilter,
    realPerson: search.realPerson === 'all' ? undefined : search.realPerson,
    province: search.province || undefined,
    gender: search.gender === ALL ? undefined : search.gender,
    ageMin: search.ageMin,
    ageMax: search.ageMax,
    createdFrom: search.createdFrom || undefined,
    createdTo: search.createdTo || undefined,
    lastOnline: search.lastOnline === ALL ? undefined : search.lastOnline,
    platform: search.platform === ALL ? undefined : search.platform,
    sortBy,
    sortOrder,
  })

  const users = data?.users ?? []
  const pagination = data?.pagination

  const setPage = (next: number) => {
    navigate({ search: (prev) => ({ ...prev, page: next }) })
  }

  // Los filtros resetean a página 1 y no acumulan historial propio (replace):
  // solo la paginación empuja una entrada nueva, así "atrás" avanza filtro por
  // filtro en vez de letra por letra en el buscador.
  const onFilterChange = (patch: Partial<z.infer<typeof usersSearchSchema>>) => {
    navigate({ search: (prev) => ({ ...prev, ...patch, page: 1 }), replace: true })
  }

  const onAgeChange = (key: 'ageMin' | 'ageMax', raw: string) => {
    const value = Number(raw)
    onFilterChange({ [key]: raw && value >= 18 && value <= 120 ? value : undefined })
  }

  const onClearFilters = () => {
    navigate({
      search: (prev) => ({ sortBy: prev.sortBy, sortOrder: prev.sortOrder }),
      replace: true,
    })
  }

  const handlePremiumChange = (value: PremiumFilter) => {
    navigate({ search: (prev) => ({ ...prev, premium: value, page: 1 }), replace: true })
  }

  const handleStatusChange = (value: UserStatusFilter) => {
    navigate({ search: (prev) => ({ ...prev, status: value, page: 1 }), replace: true })
  }

  const handleRealPersonChange = (value: 'all' | 'verified' | 'unverified') => {
    navigate({ search: (prev) => ({ ...prev, realPerson: value, page: 1 }), replace: true })
  }

  const handleSortByChange = (value: UserSortBy) => {
    navigate({ search: (prev) => ({ ...prev, sortBy: value, page: 1 }), replace: true })
  }

  const handleSortOrderChange = (value: UserSortOrder) => {
    navigate({ search: (prev) => ({ ...prev, sortOrder: value, page: 1 }), replace: true })
  }

  return (
    <div className="space-y-6">
      <div className="page-header flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Usuarios</h1>
          <p className="text-muted-foreground">
            Listado de usuarios registrados en la aplicación
          </p>
        </div>
        <Button variant="outline" size="icon" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {/* Filtros */}
      <div className="filter-bar flex flex-wrap items-end gap-4">
        <FilterField label="Buscar" htmlFor="f-search" className="w-full sm:w-[260px]">
          <Input
            id="f-search"
            placeholder="Nombre, email o ID"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </FilterField>
        <FilterField label="Plan" htmlFor="f-plan">
          <Select value={premiumFilter} onValueChange={(v) => handlePremiumChange(v as PremiumFilter)}>
            <SelectTrigger id="f-plan" className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los planes</SelectItem>
              <SelectItem value="premium">Premium</SelectItem>
              <SelectItem value="free">Gratis</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
        <FilterField label="Estado de la cuenta" htmlFor="f-status">
          <Select value={statusFilter} onValueChange={(v) => handleStatusChange(v as UserStatusFilter)}>
            <SelectTrigger id="f-status" className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              <SelectItem value="active">Activas</SelectItem>
              <SelectItem value="disabled">Deshabilitadas</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
        <FilterField label="Persona real" htmlFor="f-real-person">
          <Select
            value={search.realPerson}
            onValueChange={(v) => handleRealPersonChange(v as 'all' | 'verified' | 'unverified')}
          >
            <SelectTrigger id="f-real-person" className="w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              <SelectItem value="verified">Verificadas</SelectItem>
              <SelectItem value="unverified">Sin verificar</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
        <FilterField label="Se registró desde" htmlFor="f-platform">
          <Select
            value={search.platform}
            onValueChange={(v) => onFilterChange({ platform: v as UserPlatform | typeof ALL })}
          >
            <SelectTrigger id="f-platform" className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas</SelectItem>
              <SelectItem value="android">Android</SelectItem>
              <SelectItem value="ios">iPhone</SelectItem>
              <SelectItem value="web">Web</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
        <FilterField label="Ordenar por" htmlFor="f-sort">
          <Select value={sortBy} onValueChange={(v) => handleSortByChange(v as UserSortBy)}>
            <SelectTrigger id="f-sort" className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt">Fecha de registro</SelectItem>
              <SelectItem value="premiumUntil">Vencimiento premium</SelectItem>
              <SelectItem value="lastOnlineAt">Última conexión</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
        <FilterField label="Orden" htmlFor="f-order">
          <Select value={sortOrder} onValueChange={(v) => handleSortOrderChange(v as UserSortOrder)}>
            <SelectTrigger id="f-order" className="w-[170px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="desc">Más reciente primero</SelectItem>
              <SelectItem value="asc">Más antiguo primero</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
        <Button variant="outline" onClick={() => setShowAdvanced((v) => !v)} aria-expanded={showAdvanced}>
          <SlidersHorizontal className="h-4 w-4" />
          Más filtros{advancedCount > 0 ? ` (${advancedCount})` : ''}
        </Button>
        {hasAnyFilter && (
          <Button variant="ghost" onClick={onClearFilters}>
            Limpiar filtros
          </Button>
        )}
      </div>

      {showAdvanced && (
        <div className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="f-province">Provincia</Label>
            <Select
              value={search.province || ALL}
              onValueChange={(v) => onFilterChange({ province: v === ALL ? '' : v })}
            >
              <SelectTrigger id="f-province" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Todas</SelectItem>
                {PROVINCES.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f-gender">Identidad de género</Label>
            <Select
              value={search.gender}
              onValueChange={(v) => onFilterChange({ gender: v as UserGender | typeof ALL })}
            >
              <SelectTrigger id="f-gender" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Todas</SelectItem>
                {(Object.keys(GENDER_LABELS) as UserGender[]).map((g) => (
                  <SelectItem key={g} value={g}>
                    {GENDER_LABELS[g]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f-age-min">Edad</Label>
            <div className="flex items-center gap-2">
              <Input
                id="f-age-min"
                type="number"
                min={18}
                max={120}
                placeholder="Desde"
                aria-label="Edad mínima"
                defaultValue={search.ageMin ?? ''}
                key={`min-${search.ageMin ?? ''}`}
                onBlur={(e) => onAgeChange('ageMin', e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
              <Input
                type="number"
                min={18}
                max={120}
                placeholder="Hasta"
                aria-label="Edad máxima"
                defaultValue={search.ageMax ?? ''}
                key={`max-${search.ageMax ?? ''}`}
                onBlur={(e) => onAgeChange('ageMax', e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f-last-online">Última conexión</Label>
            <Select
              value={search.lastOnline}
              onValueChange={(v) =>
                onFilterChange({ lastOnline: v as UserLastOnlineFilter | typeof ALL })
              }
            >
              <SelectTrigger id="f-last-online" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Cualquiera</SelectItem>
                <SelectItem value="24h">Últimas 24 horas</SelectItem>
                <SelectItem value="7d">Últimos 7 días</SelectItem>
                <SelectItem value="30d">Últimos 30 días</SelectItem>
                <SelectItem value="inactive30d">Sin entrar hace más de 30 días</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f-created-from">Se registró desde</Label>
            <Input
              id="f-created-from"
              type="date"
              value={search.createdFrom}
              max={search.createdTo || undefined}
              onChange={(e) => onFilterChange({ createdFrom: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f-created-to">Se registró hasta</Label>
            <Input
              id="f-created-to"
              type="date"
              value={search.createdTo}
              min={search.createdFrom || undefined}
              onChange={(e) => onFilterChange({ createdTo: e.target.value })}
            />
          </div>
        </div>
      )}

      {/* Tabla */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Usuario</TableHead>
              <TableHead>Plataforma</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Vencimiento</TableHead>
              <TableHead className="text-right">Total gastado</TableHead>
              <TableHead className="text-right">Swipes</TableHead>
              <TableHead className="text-right">Matches</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Última conexión</TableHead>
              <TableHead>Registro</TableHead>
              <TableHead className="w-[60px] text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={11} className="text-center py-8">
                  Cargando...
                </TableCell>
              </TableRow>
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={11} className="text-center py-8 text-muted-foreground">
                  No hay usuarios para mostrar
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => <UserRow key={user.id} user={user} />)
            )}
          </TableBody>
        </Table>
      </div>

      {/* Paginación */}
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
    </div>
  )
}

function UserRow({ user }: { user: User }) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [grantOpen, setGrantOpen] = useState(false)
  const [revokeOpen, setRevokeOpen] = useState(false)
  const initials = (user.name ?? '?')
    .split(' ')
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const action = user.disabled ? 'enable' : 'disable'
  const premiumStatus = getPremiumStatus(user)
  // Si ya venció, no importa que currentProvider todavía diga MANUAL (el
  // backend puede tardar en limpiarlo): no hay nada activo que cancelar.
  const hasManualPremium = premiumStatus === 'active' && user.currentProvider === 'MANUAL'
  // Si ya tiene una suscripción paga real (Apple/Google) activa, el backend
  // rechaza el grant con 409: ni mostramos la opción.
  const hasPaidSubscription =
    premiumStatus === 'active' && !!user.currentProvider && !hasManualPremium

  const onCopyId = () => {
    navigator.clipboard.writeText(user.id)
    toast.success('ID copiado')
  }

  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-3">
          <Link to="/dashboard/users/$userId" params={{ userId: user.id }} className="shrink-0">
            <Avatar>
              {user.photoUrl ? <AvatarImage src={user.photoUrl} alt={user.name ?? ''} /> : null}
              <AvatarFallback>{initials || '?'}</AvatarFallback>
            </Avatar>
          </Link>
          <div className="min-w-0">
            <Link to="/dashboard/users/$userId" params={{ userId: user.id }}>
              <p className="font-medium truncate hover:underline">
                {user.name ?? 'Sin nombre'}
                {user.realPersonVerifiedAt && (
                  <BadgeCheck
                    className="ml-1 inline h-4 w-4 text-sky-500 align-text-bottom"
                    aria-label="Persona real"
                  />
                )}
              </p>
            </Link>
            <div className="flex items-center gap-1">
              <p className="font-mono text-xs text-muted-foreground truncate">{user.id}</p>
              <button
                type="button"
                onClick={onCopyId}
                className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
                aria-label="Copiar ID"
                title="Copiar ID"
              >
                <Copy className="h-3 w-3" />
              </button>
            </div>
            {user.email && (
              <p className="text-xs text-muted-foreground truncate">{user.email}</p>
            )}
          </div>
        </div>
      </TableCell>
      <TableCell className="text-sm">
        {user.platform ? PLATFORM_LABELS[user.platform] : <span className="text-muted-foreground">—</span>}
      </TableCell>
      <TableCell>
        {premiumStatus === 'active' && (
          <div className="flex flex-col gap-1">
            <Badge className="border-transparent bg-premium text-premium-foreground">Premium</Badge>
            {user.currentPlan && (
              <span className="text-xs text-muted-foreground">
                {user.currentPlan}
                {user.currentProvider ? ` · ${user.currentProvider}` : ''}
              </span>
            )}
          </div>
        )}
        {premiumStatus === 'expired' && (
          <Badge variant="outline" className="text-muted-foreground">
            Fue premium
          </Badge>
        )}
        {premiumStatus === 'free' && <Badge variant="secondary">Gratis</Badge>}
      </TableCell>
      <TableCell>
        <span className="text-sm">{formatDate(user.premiumUntil)}</span>
      </TableCell>
      <TableCell className="text-right">
        {user.totalSpent.length === 0 ? (
          <span className="text-muted-foreground font-mono text-sm">—</span>
        ) : (
          <div className="flex flex-col items-end gap-0.5">
            {user.totalSpent.map((spend) => (
              <span key={spend.currency} className="font-mono text-sm">
                {formatCurrency(spend.amount, spend.currency)}
              </span>
            ))}
          </div>
        )}
      </TableCell>
      <TableCell className="text-right font-mono">
        {formatNumber(user.swipesCount)}
      </TableCell>
      <TableCell className="text-right font-mono">
        {formatNumber(user.matchesCount)}
      </TableCell>
      <TableCell>
        {user.disabled ? (
          <Badge variant="destructive" className="gap-1">
            <ShieldOff className="h-3 w-3" />
            Deshabilitado
          </Badge>
        ) : (
          <Badge variant="outline">Activo</Badge>
        )}
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {user.lastOnlineAt ? formatDate(user.lastOnlineAt) : '—'}
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {formatDate(user.createdAt)}
      </TableCell>
      <TableCell className="text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {user.disabled ? (
              <DropdownMenuItem onSelect={() => setDialogOpen(true)}>
                <ShieldCheck className="h-4 w-4" />
                Habilitar
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => setDialogOpen(true)}
              >
                <ShieldOff className="h-4 w-4" />
                Deshabilitar
              </DropdownMenuItem>
            )}
            {!hasPaidSubscription && (
              <DropdownMenuItem onSelect={() => setGrantOpen(true)}>
                <Crown className="h-4 w-4" />
                {hasManualPremium ? 'Cambiar fecha de premium' : 'Otorgar premium manual'}
              </DropdownMenuItem>
            )}
            {hasManualPremium && (
              <DropdownMenuItem variant="destructive" onSelect={() => setRevokeOpen(true)}>
                <Ban className="h-4 w-4" />
                Cancelar premium manual
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <UserStatusDialog
          userId={user.id}
          userName={user.name}
          action={action}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
        />
        <GrantPremiumDialog
          userId={user.id}
          userName={user.name}
          open={grantOpen}
          onOpenChange={setGrantOpen}
        />
        <RevokePremiumDialog
          userId={user.id}
          userName={user.name}
          open={revokeOpen}
          onOpenChange={setRevokeOpen}
        />
      </TableCell>
    </TableRow>
  )
}

function formatDate(date: string | null) {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function formatNumber(num: number) {
  return new Intl.NumberFormat('es-AR').format(num)
}

function formatCurrency(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${amount.toFixed(2)} ${currency}`
  }
}
