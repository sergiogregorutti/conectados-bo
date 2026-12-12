// Estadísticas precalculadas por la API (cron nocturno + "Actualizar").
// Ver conectados-api/src/modules/admin/stats/CLAUDE.md.

export type StatsPeriod = '7d' | '30d' | 'all'

export interface StatsDailyRow {
  day: string // YYYY-MM-DD, día de Argentina
  signups: number
  matches: number
  messages: number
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
}

export interface StatsResponse {
  computedAt: string | null
  today: string
  from: string
  to: string
  daily: StatsDailyRow[]
  snapshot: StatsSnapshot | null
}
