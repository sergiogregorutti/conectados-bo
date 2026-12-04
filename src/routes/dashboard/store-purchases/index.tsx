import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { CheckCircle2, HelpCircle, Info, Receipt, Search, XCircle } from 'lucide-react'
import { useLookupStorePurchase, useRegisterStorePurchase } from '@/hooks/useStorePurchases'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
import type { StoreProvider, StorePurchaseLookup } from '@/types/storePurchase'

export const Route = createFileRoute('/dashboard/store-purchases/')({
  component: StorePurchasesPage,
})

const RECEIPT_HELP: Record<StoreProvider, string> = {
  GOOGLE:
    'Play Console → Administración de pedidos → buscá el pedido (por mail o GPA) → "Copiar el token de compra". El número GPA no sirve: es corto (ej. "GPA.3329-..."); el token es un texto largo, sin ese formato.',
  APPLE: 'El transactionId de la compra (App Store Connect o el recibo que le llegó por mail al usuario).',
}

// Las claves son los valores que devuelve la API (prisma: SubscriptionPlan /
// SubscriptionStatus). Si la API suma uno nuevo que no está acá, se muestra
// el valor crudo como fallback: nunca queda en blanco.
const PLAN_LABELS: Record<string, string> = {
  WEEKLY: 'Semanal',
  MONTHLY: 'Mensual',
  YEARLY: 'Anual',
}

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Activa',
  IN_TRIAL: 'En período de prueba',
  IN_GRACE: 'Venció, en período de gracia',
  ON_HOLD: 'En espera de pago',
  CANCELED: 'Cancelada',
  EXPIRED: 'Vencida',
  REFUNDED: 'Reembolsada',
  REVOKED: 'Revocada',
}

// Verde = vigente, gris = no vigente. Así no hay que saber inglés para
// entender de un vistazo si la compra sigue activa o no.
const ACTIVE_STATUSES = new Set(['ACTIVE', 'IN_TRIAL', 'IN_GRACE'])

function HelpTip({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <HelpCircle className="h-3.5 w-3.5 shrink-0 cursor-help text-muted-foreground" />
      </TooltipTrigger>
      <TooltipContent className="max-w-64">{text}</TooltipContent>
    </Tooltip>
  )
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })

function StorePurchasesPage() {
  const [provider, setProvider] = useState<StoreProvider>('GOOGLE')
  const [receipt, setReceipt] = useState('')
  const [userId, setUserId] = useState('')
  const [note, setNote] = useState('')
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)

  const lookup = useLookupStorePurchase()
  const register = useRegisterStorePurchase()
  const result: StorePurchaseLookup | undefined = lookup.data

  const onLookup = (e: React.FormEvent) => {
    e.preventDefault()
    register.reset()
    lookup.mutate({ provider, receipt: receipt.trim() })
  }

  const onRegister = () => {
    register.mutate(
      {
        provider,
        receipt: receipt.trim(),
        userId: result?.receiptUserId ? undefined : userId.trim() || undefined,
        note: note.trim() || undefined,
      },
      {
        // Re-consulta para que la tarjeta muestre "ya está registrada".
        onSuccess: () => lookup.mutate({ provider, receipt: receipt.trim() }),
        onSettled: () => setIsConfirmOpen(false),
      },
    )
  }

  const ownerId = result?.registeredUserId ?? result?.receiptUserId ?? (userId.trim() || null)
  const needsUserId = Boolean(result && !result.registeredUserId && !result.receiptUserId)
  const canRegister =
    Boolean(result) &&
    !result?.registeredUserId &&
    (result?.receiptUserId ? result.receiptUserExists : userId.trim().length > 0)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Receipt className="h-6 w-6" /> Compras de tienda
        </h1>
        <p className="mt-1 text-muted-foreground">
          A veces Google o Apple le cobran a alguien, pero por una falla la app nunca se entera y
          esa persona no queda como premium. Esta pantalla sirve para eso: buscás el pago en la
          tienda y, si corresponde, le activás el premium a mano.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-md border border-primary/30 bg-primary/5 p-4 text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="space-y-1.5">
          <p>
            <strong>Usala cuando</strong> un usuario avisa que Google o Apple le cobraron pero la
            app le sigue mostrando "Free" (no premium).
          </p>
          <p>
            <strong>No la uses</strong> si lo que querés es regalar premium sin que haya un cobro
            real de por medio: para eso está "Otorgar premium manual" en la pantalla de Usuarios.
          </p>
          <p className="text-muted-foreground">
            Consultar un recibo no cobra nada ni le genera un cargo nuevo a nadie: solo lee lo que
            Google o Apple ya hicieron. El cobro solo pasa si vos apretás "Registrar compra" al
            final.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>1. Buscar el pago en la tienda</CardTitle>
          <p className="text-sm text-muted-foreground">
            Necesitás pegar un código que vos mismo copiás desde Play Console o App Store Connect,
            no un dato que te pase el usuario. Elegí primero en qué tienda compró.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={onLookup} method="post" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-[200px_1fr]">
              <div className="space-y-2">
                <Label>Tienda</Label>
                <Select
                  value={provider}
                  onValueChange={(v) => {
                    setProvider(v as StoreProvider)
                    lookup.reset()
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GOOGLE">Google Play</SelectItem>
                    <SelectItem value="APPLE">App Store</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="receipt">
                  {provider === 'GOOGLE' ? 'Token de compra' : 'Transaction ID'}
                </Label>
                <Textarea
                  id="receipt"
                  value={receipt}
                  onChange={(e) => {
                    setReceipt(e.target.value)
                    lookup.reset()
                  }}
                  rows={3}
                  className="font-mono text-xs"
                />
                <p className="text-xs text-muted-foreground">{RECEIPT_HELP[provider]}</p>
              </div>
            </div>
            <Button type="submit" disabled={receipt.trim().length < 4 || lookup.isPending}>
              <Search className="mr-2 h-4 w-4" />
              {lookup.isPending ? 'Consultando…' : 'Consultar'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {result && (
        <Card>
          <CardHeader>
            <CardTitle>2. Esto es lo que encontramos</CardTitle>
            <p className="text-sm text-muted-foreground">
              Revisá que la fecha y el estado tengan sentido antes de seguir.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid gap-x-6 gap-y-2 text-sm md:grid-cols-2">
              <dt className="text-muted-foreground">Plan que compró</dt>
              <dd>
                {PLAN_LABELS[result.plan] ?? result.plan}{' '}
                <span className="text-muted-foreground">({result.productId})</span>
              </dd>
              <dt className="flex items-center gap-1 text-muted-foreground">
                Estado
                <HelpTip text="En verde: la suscripción sigue vigente hoy. En gris: ya no está vigente (venció, la cancelaron o se la reembolsaron)." />
              </dt>
              <dd>
                <Badge
                  variant={ACTIVE_STATUSES.has(result.status) ? 'default' : 'secondary'}
                >
                  {STATUS_LABELS[result.status] ?? result.status}
                </Badge>
                {result.isInTrial && <Badge className="ml-2">Prueba gratis</Badge>}
              </dd>
              <dt className="text-muted-foreground">Empezó / vence</dt>
              <dd>
                {formatDate(result.startedAt)} → {formatDate(result.expiresAt)}
              </dd>
              <dt className="flex items-center gap-1 text-muted-foreground">
                Se renueva sola
                <HelpTip text="Si dice Sí, Google o Apple le van a volver a cobrar automáticamente cuando venza. Si dice No, cuando venza se corta." />
              </dt>
              <dd>{result.autoRenewEnabled ? 'Sí' : 'No'}</dd>
              <dt className="flex items-center gap-1 text-muted-foreground">
                Número de pedido
                <HelpTip text="Es solo para tus registros/soporte: no hace falta hacer nada con este dato." />
              </dt>
              <dd className="font-mono text-xs">{result.latestTransactionId ?? '—'}</dd>
              <dt className="flex items-center gap-1 text-muted-foreground">
                ¿A quién pertenece?
                <HelpTip text="Google suele guardar qué usuario de Conectados hizo la compra. Apple no siempre lo guarda: ahí vas a tener que indicarlo vos más abajo." />
              </dt>
              <dd>
                {result.receiptUserId ? (
                  <span className="flex items-center gap-2">
                    <Link
                      to="/dashboard/users/$userId"
                      params={{ userId: result.receiptUserId }}
                      className="font-mono text-xs underline"
                    >
                      {result.receiptUserId}
                    </Link>
                    {result.receiptUserExists ? (
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    ) : (
                      <span className="flex items-center gap-1 text-destructive">
                        <XCircle className="h-4 w-4" /> ese usuario no existe o está borrado
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    La tienda no indica de quién es esta compra: completá el ID más abajo
                  </span>
                )}
              </dd>
            </dl>

            {result.registeredUserId ? (
              <p className="flex items-start gap-2 rounded-md border border-green-500/30 bg-green-500/5 p-3 text-sm">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-500" />
                <span>
                  Esta compra <strong>ya está registrada</strong>, a{' '}
                  <Link
                    to="/dashboard/users/$userId"
                    params={{ userId: result.registeredUserId }}
                    className="font-mono text-xs underline"
                  >
                    {result.registeredUserId}
                  </Link>
                  . No hace falta hacer nada más: el usuario ya tiene el premium de esta compra.
                </span>
              </p>
            ) : (
              <div className="space-y-4 border-t pt-4">
                <h3 className="text-sm font-medium">3. Registrarla (solo si falta)</h3>
                {needsUserId && (
                  <div className="space-y-2 rounded-md border p-3">
                    <Label htmlFor="userId" className="flex items-center gap-1">
                      ID del usuario
                      <span className="font-normal text-muted-foreground">
                        (obligatorio: la tienda no dice quién compró)
                      </span>
                    </Label>
                    <Input
                      id="userId"
                      value={userId}
                      onChange={(e) => setUserId(e.target.value)}
                      className="font-mono text-xs"
                      placeholder="Pegá el ID del usuario"
                    />
                    <p className="text-xs text-muted-foreground">
                      Pedile a la persona su email y buscalo en{' '}
                      <Link to="/dashboard/users" className="underline">
                        Usuarios
                      </Link>
                      : ahí vas a ver y poder copiar su ID.
                    </p>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="note">Nota (opcional)</Label>
                  <Input
                    id="note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={300}
                    placeholder='Ej: "El usuario avisó por mail que pagó y no le activó"'
                  />
                  <p className="text-xs text-muted-foreground">
                    Queda guardada en el historial del usuario, para quien vea esto después.
                  </p>
                </div>
                <Button disabled={!canRegister || register.isPending} onClick={() => setIsConfirmOpen(true)}>
                  Registrar compra
                </Button>
                {!canRegister && !needsUserId && (
                  <p className="text-xs text-muted-foreground">
                    No se puede registrar: el usuario del recibo no existe o fue borrado.
                  </p>
                )}
                {register.data && (
                  <p className="flex items-center gap-2 text-sm text-green-600">
                    <CheckCircle2 className="h-4 w-4" />
                    Listo, el usuario ya quedó premium hasta{' '}
                    {register.data.premiumUntil ? formatDate(register.data.premiumUntil) : '—'}.
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Confirmás que le activamos el premium?</AlertDialogTitle>
            <AlertDialogDescription>
              Le vamos a dar el plan {result ? PLAN_LABELS[result.plan] ?? result.plan : ''} de{' '}
              {provider === 'GOOGLE' ? 'Google' : 'Apple'} al usuario{' '}
              <span className="font-mono">{ownerId}</span>, vigente hasta{' '}
              {result ? formatDate(result.expiresAt) : '—'}. No se le cobra nada nuevo: ese cobro
              ya lo hizo la tienda antes. Esta acción queda guardada en su historial.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={register.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={register.isPending} onClick={onRegister}>
              {register.isPending ? 'Registrando…' : 'Registrar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
