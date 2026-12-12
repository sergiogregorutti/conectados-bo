import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { toast } from 'sonner'
import { RefreshCw } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useRefreshStats, useStats } from '@/hooks/useStats'
import { StatCard } from '@/components/dashboard/StatCard'
import { FilterField } from '@/components/FilterField'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatNumber, formatPercent } from '@/lib/format'
import { getErrorMessage } from '@/lib/errors'
import type { StatsDailyRow, StatsPeriod, StatsSnapshot } from '@/types/stats'

const LAUNCH_DAY = '2026-11-19'

const searchSchema = z.object({
  period: z.enum(['7d', '30d', 'all']).default('30d').catch('30d'),
})

export const Route = createFileRoute('/dashboard/stats/')({
  validateSearch: searchSchema,
  component: StatsPage,
})

const PERIOD_LABELS: Record<StatsPeriod, string> = {
  '7d': 'Últimos 7 días',
  '30d': 'Últimos 30 días',
  all: 'Desde el lanzamiento (19/11)',
}

const GENDER_LABELS: Record<string, string> = {
  MALE: 'Varones',
  FEMALE: 'Mujeres',
  NON_BINARY: 'No binario',
  TRANS_MALE: 'Varones trans',
  TRANS_FEMALE: 'Mujeres trans',
  UNKNOWN: 'Sin dato',
}

const PROVIDER_LABELS: Record<string, string> = {
  GOOGLE: 'Google Play',
  APPLE: 'App Store',
  MANUAL: 'Otorgado a mano o por cupón',
  STRIPE: 'Stripe',
  MERCADO_PAGO: 'Mercado Pago',
}

// Hoy en Argentina, YYYY-MM-DD.
const artToday = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())

const addDays = (day: string, days: number) => {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// "2026-11-19" → "19/11" (sin pasar por Date: evita correrse un día por zona horaria).
const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`

const pct = (part: number, total: number) => (total > 0 ? (part / total) * 100 : 0)

const formatComputedAt = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

function periodRange(period: StatsPeriod): { from: string; to: string } {
  const to = artToday()
  if (period === 'all') return { from: LAUNCH_DAY, to }
  return { from: addDays(to, period === '7d' ? -6 : -29), to }
}

function StatsPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const range = periodRange(search.period)
  const { data, isLoading, isError, error, refetch } = useStats(range)
  const refresh = useRefreshStats()

  const onRefresh = () => {
    refresh.mutate(undefined, {
      onSuccess: () => toast.success('Estadísticas actualizadas'),
      onError: (err) => toast.error(getErrorMessage(err, 'No se pudieron actualizar las estadísticas')),
    })
  }

  return (
    <div className="space-y-6">
      <div className="page-header flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Estadísticas</h1>
          <p className="text-muted-foreground">
            {data?.computedAt
              ? `Datos al ${formatComputedAt(data.computedAt)} h. Se recalculan todas las noches.`
              : 'Totales y porcentajes de la comunidad. Nunca datos de una persona.'}
          </p>
        </div>
        <Button variant="outline" onClick={onRefresh} disabled={refresh.isPending}>
          <RefreshCw className={`h-4 w-4 ${refresh.isPending ? 'animate-spin' : ''}`} />
          Actualizar
        </Button>
      </div>

      <div className="filter-bar flex flex-wrap items-end gap-4">
        <FilterField label="Período" htmlFor="f-period">
          <Select
            value={search.period}
            onValueChange={(v) => navigate({ search: { period: v as StatsPeriod }, replace: true })}
          >
            <SelectTrigger id="f-period" className="w-[240px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(PERIOD_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>
      </div>

      {isLoading && <LoadingState />}

      {isError && (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 py-6">
            <p className="text-sm text-muted-foreground">
              {getErrorMessage(error, 'No se pudieron cargar las estadísticas.')}
            </p>
            <Button variant="outline" onClick={() => refetch()}>
              Reintentar
            </Button>
          </CardContent>
        </Card>
      )}

      {data && !data.computedAt && (
        <Card>
          <CardContent className="py-6 text-sm text-muted-foreground">
            Todavía no se calcularon las estadísticas. Tocá <strong>Actualizar</strong> para calcularlas
            ahora (tarda unos segundos), o esperá a la corrida de esta noche.
          </CardContent>
        </Card>
      )}

      {data?.computedAt && (
        <>
          {data.snapshot && <CommunityCards snapshot={data.snapshot} />}
          <PeriodSection daily={data.daily} today={data.today} />
          {data.snapshot?.activity && <ActivitySection activity={data.snapshot.activity} />}
          {data.snapshot && <WhoSection snapshot={data.snapshot} />}
        </>
      )}
    </div>
  )
}

function LoadingState() {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-64" />
    </div>
  )
}

function CommunityCards({ snapshot }: { snapshot: StatsSnapshot }) {
  const t = snapshot.totals
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">La comunidad hoy</h2>
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-5">
        <StatCard label="Cuentas" value={formatNumber(t.accounts)} hint="Sin contar las dadas de baja" />
        <StatCard
          label="Perfiles completos"
          value={formatPercent(pct(t.profilesComplete, t.accounts))}
          hint={`${formatNumber(t.profilesComplete)} cuentas`}
        />
        <StatCard
          label="Activas en 7 días"
          value={formatNumber(t.active7d)}
          hint={`${formatPercent(pct(t.active7d, t.accounts))} · ${formatNumber(t.active1d)} en 24 h`}
          tooltip="Cuentas que abrieron la app al menos una vez en los últimos 7 días"
        />
        <StatCard
          label="Persona real"
          value={formatPercent(pct(t.realPerson, t.accounts))}
          hint={`${formatNumber(t.realPerson)} verificadas`}
        />
        <StatCard
          label="Premium activos"
          value={formatNumber(t.premium)}
          hint={`${formatPercent(pct(t.premium, t.accounts))} de las cuentas`}
        />
      </div>
    </section>
  )
}

type DailyKey = 'signups' | 'matches' | 'messages' | 'likes' | 'swipers'

function PeriodSection({ daily, today }: { daily: StatsDailyRow[]; today: string }) {
  const sum = (key: 'signups' | 'matches' | 'messages') => daily.reduce((acc, d) => acc + d[key], 0)
  const signups = sum('signups')
  const matches = sum('matches')
  const messages = sum('messages')
  const hasToday = daily.some((d) => d.day === today)

  // Descubrir: solo días con swipes contados; el promedio de personas por día
  // deja afuera hoy, que está incompleto.
  const withSwipes = daily.filter((d) => d.swipes !== null)
  const swipes = withSwipes.reduce((acc, d) => acc + (d.swipes ?? 0), 0)
  const likes = withSwipes.reduce((acc, d) => acc + (d.likes ?? 0), 0)
  const closedDays = withSwipes.filter((d) => d.day !== today)
  const avgSwipers =
    closedDays.length > 0
      ? Math.round(closedDays.reduce((acc, d) => acc + (d.swipers ?? 0), 0) / closedDays.length)
      : null
  const matchesWithSwipes = withSwipes.reduce((acc, d) => acc + d.matches, 0)
  const decimal = (v: number) => v.toLocaleString('es-AR', { maximumFractionDigits: 1 })

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Actividad del período</h2>
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <StatCard
          label="Cuentas creadas"
          value={formatNumber(signups)}
          tooltip="Incluye las cuentas que después se dieron de baja. Por eso puede superar a Cuentas."
        />
        <StatCard label="Matches" value={formatNumber(matches)} />
        <StatCard label="Mensajes" value={formatNumber(messages)} />
        <StatCard
          label="Mensajes por match"
          value={matches > 0 ? decimal(messages / matches) : '—'}
          tooltip="Promedio: mensajes del período dividido matches del período"
        />
      </div>
      {withSwipes.length > 0 && (
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-5">
          <StatCard label="Swipes" value={formatNumber(swipes)} hint="Perfiles vistos en Descubrir" />
          <StatCard label="Likes" value={formatNumber(likes)} tooltip="Incluye los superlikes" />
          <StatCard
            label="Likes sobre swipes"
            value={formatPercent(pct(likes, swipes))}
            tooltip="Qué porcentaje de los perfiles vistos recibió un like"
          />
          <StatCard
            label="Personas en Descubrir"
            value={avgSwipers !== null ? formatNumber(avgSwipers) : '—'}
            hint="Promedio por día"
            tooltip="Promedio de personas distintas que hicieron al menos un swipe cada día (sin contar hoy)"
          />
          <StatCard
            label="Likes por match"
            value={matchesWithSwipes > 0 ? decimal(likes / matchesWithSwipes) : '—'}
            tooltip="Promedio: likes del período dividido matches del período"
          />
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <DailyChart
          title="Cuentas creadas por día"
          data={daily}
          dataKey="signups"
          today={today}
          className="lg:col-span-2"
        />
        <DailyChart title="Matches por día" data={daily} dataKey="matches" today={today} />
        <DailyChart title="Mensajes por día" data={daily} dataKey="messages" today={today} />
        {withSwipes.length > 0 && (
          <>
            <DailyChart title="Likes por día" data={daily} dataKey="likes" today={today} />
            <DailyChart
              title="Personas en Descubrir por día"
              data={daily}
              dataKey="swipers"
              today={today}
            />
          </>
        )}
      </div>
      {hasToday && (
        <p className="text-xs text-muted-foreground">
          La barra más clara es hoy: tiene lo contado hasta la última actualización.
        </p>
      )}
    </section>
  )
}

function DailyChart({
  title,
  data,
  dataKey,
  today,
  className,
}: {
  title: string
  data: StatsDailyRow[]
  dataKey: DailyKey
  today: string
  className?: string
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ left: -8, right: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="day"
                tickFormatter={shortDay}
                stroke="var(--muted-foreground)"
                fontSize={12}
                minTickGap={16}
              />
              <YAxis
                stroke="var(--muted-foreground)"
                fontSize={12}
                allowDecimals={false}
                tickFormatter={(v: number) => v.toLocaleString('es-AR', { notation: 'compact' })}
              />
              <Tooltip
                cursor={{ fill: 'var(--accent)' }}
                labelFormatter={(v) => (String(v) === today ? `${shortDay(String(v))} (hoy, parcial)` : shortDay(String(v)))}
                formatter={(v) => [formatNumber(Number(v)), title.replace(' por día', '')]}
                contentStyle={{
                  background: 'var(--popover)',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  color: 'var(--popover-foreground)',
                }}
              />
              <Bar dataKey={dataKey} radius={[4, 4, 0, 0]}>
                {data.map((d) => (
                  <Cell key={d.day} fill="var(--chart-1)" fillOpacity={d.day === today ? 0.35 : 1} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

function WhoSection({ snapshot }: { snapshot: StatsSnapshot }) {
  const p = snapshot.platforms
  const platformTotal = p.android + p.ios + p.web
  const genderTotal = Object.values(snapshot.genders).reduce((a, b) => a + b, 0)
  const ageTotal = snapshot.ages.reduce((a, b) => a + b.count, 0)
  const top = snapshot.provinces.slice(0, 10)
  const rest = snapshot.provinces.slice(10)
  const restCount = rest.reduce((a, b) => a + b.count, 0)
  const provinceTotal = snapshot.provinces.reduce((a, b) => a + b.count, 0)
  const provinceRows = [
    ...top.map((r) => ({
      label: r.province === 'Buenos Aires' ? 'Provincia de Buenos Aires' : r.province,
      count: r.count,
    })),
    ...(rest.length > 0 ? [{ label: `Otras ${rest.length} provincias`, count: restCount }] : []),
  ]
  const premiumRows = Object.entries(snapshot.premiumByProvider)
    .map(([provider, count]) => ({ label: PROVIDER_LABELS[provider] ?? provider, count }))
    .sort((a, b) => b.count - a.count)
  const premiumTotal = premiumRows.reduce((a, b) => a + b.count, 0)

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Quiénes son</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Desde dónde se registraron</CardTitle>
            <CardDescription>Plataforma con la que se creó cada cuenta</CardDescription>
          </CardHeader>
          <CardContent>
            <BarList
              total={platformTotal}
              rows={[
                { label: 'Android', count: p.android },
                { label: 'iPhone', count: p.ios },
                { label: 'Web', count: p.web },
              ]}
            />
            {p.unknown > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">
                {formatNumber(p.unknown)} cuentas sin dato (anteriores al lanzamiento o creadas a mano).
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Premium activos por tienda</CardTitle>
            <CardDescription>Suscripciones vigentes</CardDescription>
          </CardHeader>
          <CardContent>
            {premiumRows.length > 0 ? (
              <BarList total={premiumTotal} rows={premiumRows} />
            ) : (
              <p className="text-sm text-muted-foreground">No hay suscripciones vigentes.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Identidad de género</CardTitle>
            <CardDescription>Perfiles completos</CardDescription>
          </CardHeader>
          <CardContent>
            <BarList
              total={genderTotal}
              rows={Object.entries(snapshot.genders)
                .map(([gender, count]) => ({ label: GENDER_LABELS[gender] ?? gender, count }))
                .sort((a, b) => b.count - a.count)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Edad</CardTitle>
            <CardDescription>Perfiles completos, por rango</CardDescription>
          </CardHeader>
          <CardContent>
            <BarList total={ageTotal} rows={snapshot.ages.map((a) => ({ label: `${a.range} años`, count: a.count }))} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Provincias</CardTitle>
            <CardDescription>
              Perfiles completos con ubicación en Argentina
              {snapshot.provincesAbroad > 0 && ` · ${formatNumber(snapshot.provincesAbroad)} en el exterior, fuera del ranking`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BarList total={provinceTotal} rows={provinceRows} />
          </CardContent>
        </Card>
      </div>
    </section>
  )
}

const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

// Mapa de calor: 7 filas (lunes a domingo) x 24 horas, intensidad según mensajes.
function ActivitySection({ activity }: { activity: NonNullable<StatsSnapshot['activity']> }) {
  const grid = activity.messagesByHour
  const max = Math.max(1, ...grid.flat())
  const byHour = Array.from({ length: 24 }, (_, h) => grid.reduce((acc, row) => acc + row[h], 0))
  const byDay = grid.map((row) => row.reduce((a, b) => a + b, 0))
  const total = byDay.reduce((a, b) => a + b, 0)
  const peakHour = byHour.indexOf(Math.max(...byHour))
  const peakDay = byDay.indexOf(Math.max(...byDay))

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">A qué hora se usa la app</h2>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {total > 0
              ? `Pico entre las ${peakHour} y las ${(peakHour + 1) % 24} h; el día con más mensajes es el ${WEEKDAYS[peakDay].toLowerCase()}`
              : 'Sin mensajes en el período'}
          </CardTitle>
          <CardDescription>
            Mensajes enviados por día de la semana y hora (Argentina), del {shortDay(activity.from)} al{' '}
            {shortDay(activity.to)}: cuatro semanas completas.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <div className="grid min-w-[520px] grid-cols-[2.5rem_repeat(24,minmax(0,1fr))] gap-[3px] text-[10px] text-muted-foreground">
              {grid.map((row, d) => (
                <div key={d} className="contents">
                  <span className="flex items-center">{WEEKDAYS[d].slice(0, 3)}</span>
                  {row.map((n, h) => (
                    <div
                      key={h}
                      className="aspect-square rounded-[3px] bg-primary"
                      style={{ opacity: n === 0 ? 0.06 : 0.12 + 0.88 * (n / max) }}
                      title={`${WEEKDAYS[d]} ${h} h: ${formatNumber(n)} mensajes`}
                    />
                  ))}
                </div>
              ))}
              <span />
              {Array.from({ length: 24 }, (_, h) => (
                <span key={h} className="text-center">
                  {h % 3 === 0 ? h : ''}
                </span>
              ))}
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            Menos
            {[0.12, 0.34, 0.56, 0.78, 1].map((o) => (
              <span key={o} className="h-3 w-3 rounded-[3px] bg-primary" style={{ opacity: o }} />
            ))}
            Más
          </div>
        </CardContent>
      </Card>
    </section>
  )
}

// Barras horizontales con porcentaje y cantidad ("41% · 6.337").
function BarList({ rows, total }: { rows: { label: string; count: number }[]; total: number }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.label} className="space-y-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{row.label}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              <span className="font-medium text-foreground">{formatPercent(pct(row.count, total))}</span>
              {' · '}
              {formatNumber(row.count)}
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted">
            <div
              className="h-2 rounded-full bg-primary"
              style={{ width: `${Math.max(1, (row.count / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
