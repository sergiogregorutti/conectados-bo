import { createFileRoute, Link } from '@tanstack/react-router'
import { PLATFORM_LABELS } from '@/lib/platform'
import { isAxiosError } from 'axios'
import { useState } from 'react'
import {
  ArrowLeft,
  Ban,
  Calendar,
  CheckCircle2,
  Crown,
  Images,
  ShieldCheck,
  ShieldOff,
  Ticket,
  XCircle,
} from 'lucide-react'
import { useUser } from '@/hooks/useUsers'
import { getPremiumStatus } from '@/lib/premium'
import { UserStatusDialog } from '@/components/users/UserStatusDialog'
import { GrantPremiumDialog } from '@/components/users/GrantPremiumDialog'
import { RevokePremiumDialog } from '@/components/users/RevokePremiumDialog'
import { UserPhotosDialog } from '@/components/users/UserPhotosDialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type {
  CouponRedemption,
  ModerationLogEntry,
  Subscription,
  SubscriptionTransaction,
  UserDetail,
} from '@/types/user'

export const Route = createFileRoute('/dashboard/users/$userId')({
  component: UserDetailPage,
})

function UserDetailPage() {
  const { userId } = Route.useParams()
  const { data, isLoading, error } = useUser(userId)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-muted-foreground">Cargando...</p>
      </div>
    )
  }

  if (error) {
    const notFound = isAxiosError(error) && error.response?.status === 404
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-12">
        <p className="text-muted-foreground">
          {notFound ? 'Usuario no encontrado' : 'Error al cargar el usuario'}
        </p>
        <Button asChild variant="outline">
          <Link to="/dashboard/users">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver al listado
          </Link>
        </Button>
      </div>
    )
  }

  if (!data) return null

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/dashboard/users">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Usuarios
          </Link>
        </Button>
      </div>

      <UserHeader user={data} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-6">
        <StatCard label="Swipes" value={formatNumber(data.swipesCount)} />
        <StatCard label="Matches" value={formatNumber(data.matchesCount)} />
        <StatCard
          label="Total gastado"
          value={
            data.totalSpent.length === 0
              ? '—'
              : data.totalSpent
                  .map((s) => formatCurrency(s.amount, s.currency))
                  .join(' · ')
          }
        />
      </div>

      <SubscriptionsSection subscriptions={data.subscriptions} />
      <CouponsSection redemptions={data.couponRedemptions} />
      <ModerationSection log={data.moderationLog} />
    </div>
  )
}

function UserHeader({ user }: { user: UserDetail }) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [grantOpen, setGrantOpen] = useState(false)
  const [revokeOpen, setRevokeOpen] = useState(false)
  const [photosOpen, setPhotosOpen] = useState(false)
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
  const hasPaidSubscription =
    premiumStatus === 'active' && !!user.currentProvider && !hasManualPremium
  // Las subs MANUAL siempre guardan plan "MONTHLY" aunque el grant sea de 2
  // meses o una fecha custom: no es un dato real, no lo mostramos.
  const planLabel = hasManualPremium ? '—' : (user.currentPlan ?? '—')

  return (
    <Card>
      <CardContent className="flex flex-col gap-6 pt-6 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="flex min-w-0 items-center gap-4 lg:flex-1">
        <Avatar size="lg" className="size-16 shrink-0 sm:size-20">
          {user.photoUrl ? <AvatarImage src={user.photoUrl} alt={user.name ?? ''} /> : null}
          <AvatarFallback className="text-xl">{initials || '?'}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="break-words text-xl font-bold sm:text-2xl">{user.name ?? 'Sin nombre'}</h1>
            {premiumStatus === 'active' && <Badge className="border-transparent bg-premium text-premium-foreground">Premium</Badge>}
            {premiumStatus === 'expired' && (
              <Badge variant="outline" className="text-muted-foreground">
                Fue premium
              </Badge>
            )}
            {premiumStatus === 'free' && <Badge variant="secondary">Gratis</Badge>}
            {user.disabled ? (
              <Badge variant="destructive" className="gap-1">
                <ShieldOff className="h-3 w-3" />
                Deshabilitado
              </Badge>
            ) : (
              <Badge variant="outline" className="gap-1">
                <CheckCircle2 className="h-3 w-3" />
                Activo
              </Badge>
            )}
          </div>
          <p className="break-all font-mono text-xs text-muted-foreground sm:text-sm">{user.id}</p>
          <p className="break-all text-sm text-muted-foreground">{user.email ?? 'Sin email'}</p>
        </div>
        </div>
        <Separator orientation="vertical" className="hidden h-20 lg:block" />
        <div className="grid gap-2 text-sm">
          <InfoLine label="Plan" value={planLabel} />
          <InfoLine label="Tienda" value={user.currentProvider ?? '—'} />
          <InfoLine label="Vencimiento premium" value={formatDate(user.premiumUntil)} />
          <InfoLine label="Registrado" value={formatDate(user.createdAt)} />
          <InfoLine
            label="Se registró desde"
            value={user.platform ? PLATFORM_LABELS[user.platform] : '—'}
          />
          {user.disabledAt && (
            <InfoLine label="Deshabilitado el" value={formatDate(user.disabledAt)} />
          )}
          <InfoLine
            label="Persona real"
            value={user.realPersonVerifiedAt ? formatDate(user.realPersonVerifiedAt) : 'Sin verificar'}
          />
        </div>
        <div className="flex w-full flex-wrap gap-2 [&>button]:flex-1 sm:[&>button]:flex-none lg:ml-auto lg:w-auto">
          <Button variant="outline" onClick={() => setPhotosOpen(true)}>
            <Images className="mr-2 h-4 w-4" />
            Ver fotos
          </Button>
          {!hasPaidSubscription && (
            <Button variant="outline" onClick={() => setGrantOpen(true)}>
              <Crown className="mr-2 h-4 w-4" />
              {hasManualPremium ? 'Cambiar fecha de premium' : 'Otorgar premium manual'}
            </Button>
          )}
          {hasManualPremium && (
            <Button variant="outline" onClick={() => setRevokeOpen(true)}>
              <Ban className="mr-2 h-4 w-4" />
              Cancelar premium manual
            </Button>
          )}
          {user.disabled ? (
            <Button onClick={() => setDialogOpen(true)}>
              <ShieldCheck className="mr-2 h-4 w-4" />
              Habilitar
            </Button>
          ) : (
            <Button variant="destructive" onClick={() => setDialogOpen(true)}>
              <ShieldOff className="mr-2 h-4 w-4" />
              Deshabilitar
            </Button>
          )}
        </div>
      </CardContent>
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
      <UserPhotosDialog
        userId={user.id}
        userName={user.name}
        open={photosOpen}
        onOpenChange={setPhotosOpen}
      />
    </Card>
  )
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-40 shrink-0 text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold mt-1">{value}</p>
      </CardContent>
    </Card>
  )
}

function SubscriptionsSection({ subscriptions }: { subscriptions: Subscription[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Suscripciones</CardTitle>
      </CardHeader>
      <CardContent>
        {subscriptions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin suscripciones registradas</p>
        ) : (
          <div className="space-y-6">
            {subscriptions.map((sub) => (
              <SubscriptionCard key={sub.id} subscription={sub} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function SubscriptionCard({ subscription }: { subscription: Subscription }) {
  return (
    <div className="rounded-md border p-4 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={getStatusVariant(subscription.status)}>{subscription.status}</Badge>
        <span className="font-medium">{subscription.plan}</span>
        <span className="text-sm text-muted-foreground">· {subscription.provider}</span>
        {subscription.isInTrial && <Badge variant="outline">Prueba gratis</Badge>}
        {subscription.autoRenewEnabled ? (
          <Badge variant="outline" className="gap-1">
            <CheckCircle2 className="h-3 w-3" />
            Se renueva sola
          </Badge>
        ) : (
          <Badge variant="outline" className="gap-1 text-muted-foreground">
            <XCircle className="h-3 w-3" />
            No renueva
          </Badge>
        )}
        {subscription.couponCode && (
          <Badge variant="outline" className="gap-1">
            <Ticket className="h-3 w-3" />
            {subscription.couponCode}
          </Badge>
        )}
      </div>

      <div className="grid gap-2 text-sm md:grid-cols-3">
        <InfoLine label="Inicio" value={formatDate(subscription.startedAt)} />
        <InfoLine label="Vencimiento" value={formatDate(subscription.expiresAt)} />
        <InfoLine label="Cancelada" value={formatDate(subscription.canceledAt)} />
      </div>

      {subscription.transactions.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium">Transacciones</p>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                  <TableHead>Fecha</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subscription.transactions.map((tx, idx) => (
                  <TransactionRow key={idx} transaction={tx} />
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  )
}

function TransactionRow({ transaction }: { transaction: SubscriptionTransaction }) {
  const amount = Number(transaction.priceMicros) / 1_000_000
  const isRefund = transaction.type.toUpperCase() === 'REFUND'
  return (
    <TableRow>
      <TableCell>
        <Badge variant={isRefund ? 'destructive' : 'secondary'}>{transaction.type}</Badge>
      </TableCell>
      <TableCell className="text-right font-mono">
        {isRefund ? '-' : ''}
        {formatCurrency(Math.abs(amount), transaction.currency)}
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {formatDateTime(transaction.occurredAt)}
      </TableCell>
    </TableRow>
  )
}

function CouponsSection({ redemptions }: { redemptions: CouponRedemption[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Cupones canjeados</CardTitle>
      </CardHeader>
      <CardContent>
        {redemptions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin canjes registrados</p>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead className="text-right">Días otorgados</TableHead>
                  <TableHead>Canjeado el</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {redemptions.map((r, idx) => (
                  <TableRow key={idx}>
                    <TableCell>
                      <Badge variant="outline" className="gap-1">
                        <Ticket className="h-3 w-3" />
                        {r.code}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">{r.grantDays}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDateTime(r.redeemedAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function ModerationSection({ log }: { log: ModerationLogEntry[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Historial de moderación</CardTitle>
      </CardHeader>
      <CardContent>
        {log.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin acciones de moderación</p>
        ) : (
          <ul className="space-y-3">
            {log.map((entry, idx) => (
              <li key={idx} className="flex gap-3">
                <div className="mt-1">
                  {entry.action === 'DISABLE' || entry.action === 'REVOKE_PREMIUM' ? (
                    entry.action === 'DISABLE' ? (
                      <ShieldOff className="h-4 w-4 text-destructive" />
                    ) : (
                      <Ban className="h-4 w-4 text-destructive" />
                    )
                  ) : entry.action === 'GRANT_PREMIUM' ? (
                    <Crown className="h-4 w-4 text-primary" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-green-700" />
                  )}
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        entry.action === 'DISABLE' || entry.action === 'REVOKE_PREMIUM'
                          ? 'destructive'
                          : 'outline'
                      }
                    >
                      {entry.action}
                    </Badge>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDateTime(entry.createdAt)}
                    </span>
                  </div>
                  {entry.reason && (
                    <p className="text-sm text-muted-foreground">{entry.reason}</p>
                  )}
                  <p className="text-xs text-muted-foreground font-mono">
                    Admin: {entry.adminId}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function getStatusVariant(
  status: string,
): 'default' | 'secondary' | 'destructive' | 'outline' {
  const upper = status.toUpperCase()
  if (upper === 'ACTIVE' || upper === 'IN_TRIAL') return 'default'
  if (upper === 'IN_GRACE') return 'secondary'
  if (upper === 'CANCELED' || upper === 'EXPIRED') return 'destructive'
  return 'outline'
}

function formatDate(date: string | null) {
  if (!date) return '—'
  return new Date(date).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function formatDateTime(date: string | null) {
  if (!date) return '—'
  return new Date(date).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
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
