// Estadísticas precalculadas por la API (cron nocturno + "Actualizar").
// Ver conectados-api/src/modules/admin/stats/CLAUDE.md.

export type StatsPeriod = '7d' | '30d' | 'all'

export interface StatsDailyRow {
  day: string // YYYY-MM-DD, día de Argentina
  signups: number
  matches: number
  messages: number
  /** Descubrir. null = día guardado antes de contarlos. */
  swipes: number | null
  likes: number | null
  /** Personas distintas que usaron Descubrir ese día. */
  swipers: number | null
}

export interface StatsSnapshot {
  totals: {
    accounts: number
    profilesComplete: number
    realPerson: number
    premium: number
    disabled: number
    active1d: number
    active7d: number
    active30d: number
  }
  platforms: { android: number; ios: number; web: number; unknown: number }
  genders: Record<string, number>
  ages: { range: string; count: number }[]
  provinces: { province: string; count: number }[]
  provincesAbroad: number
  premiumByProvider: Record<string, number>
  /** Mensajes por día de la semana (0 = lunes) y hora de Argentina, últimos 28 días completos. Ausente en fotos viejas. */
  activity?: { from: string; to: string; messagesByHour: number[][] }
}

export interface StatsResponse {
  computedAt: string | null
  today: string
  from: string
  to: string
  daily: StatsDailyRow[]
  snapshot: StatsSnapshot | null
}
