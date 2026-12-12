import type { Pagination } from './ad'

export type UserStatusFilter = 'active' | 'disabled' | 'all'
export type RealPersonFilter = 'verified' | 'unverified'
export type UserSortBy = 'createdAt' | 'premiumUntil' | 'lastOnlineAt'
export type UserGender = 'MALE' | 'FEMALE' | 'NON_BINARY' | 'TRANS_MALE' | 'TRANS_FEMALE'
export type UserLastOnlineFilter = '24h' | '7d' | '30d' | 'inactive30d'
export type UserSortOrder = 'asc' | 'desc'
/** Plataforma con la que se creó la cuenta (user-agent del alta). */
export type UserPlatform = 'ios' | 'android' | 'web'

export interface UserSpend {
  currency: string
  amount: number
}

export interface User {
  id: string
  name: string | null
  email: string | null
  photoUrl: string | null
  isPremium: boolean
  premiumUntil: string | null
  currentPlan: string | null
  currentProvider: string | null
  totalSpent: UserSpend[]
  swipesCount: number
  matchesCount: number
  disabled: boolean
  disabledAt: string | null
  /** "Persona real" (Didit). Solo lectura: lo asigna el servidor, el BO no lo cambia. Ausente en API vieja. */
  realPersonVerifiedAt?: string | null
  /** Última conexión. Ausente en API vieja. */
  lastOnlineAt?: string | null
  /** Plataforma del alta; null si no quedó registro. Ausente en API vieja. */
  platform?: UserPlatform | null
  createdAt: string
}

export interface SubscriptionTransaction {
  type: string
  priceMicros: string
  currency: string
  occurredAt: string
}

export interface Subscription {
  id: string
  provider: string
  plan: string
  status: string
  startedAt: string
  expiresAt: string
  canceledAt: string | null
  autoRenewEnabled: boolean
  isInTrial: boolean
  couponCode: string | null
  transactions: SubscriptionTransaction[]
}

export interface CouponRedemption {
  code: string
  grantDays: number
  redeemedAt: string
}

export interface ModerationLogEntry {
  action: 'DISABLE' | 'ENABLE' | 'GRANT_PREMIUM' | 'REVOKE_PREMIUM' | 'DELETE_PHOTO'
  adminId: string
  reason: string | null
  createdAt: string
}

export interface GrantPremiumDto {
  expiresAt: string // ISO date-time, debe ser futura
  note?: string // max 500
}

export interface RevokePremiumDto {
  reason?: string // max 500
}

export interface PremiumActionResponse {
  id: string
  isPremium: boolean
  premiumUntil: string | null
}

export interface UserPhoto {
  id: string
  url: string | null // firmada; null solo si falló la firma de esa foto puntual
  thumbnailUrl: string | null // null si la foto no tiene thumbnail
  isMain: boolean
  order: number
}

export interface UserPhotosResponse {
  photos: UserPhoto[] // orden asc, máx 6
}

export interface DeleteUserPhotoDto {
  reason: string // obligatorio, 1-500 chars
}

export interface UserDetail extends User {
  subscriptions: Subscription[]
  couponRedemptions: CouponRedemption[]
  moderationLog: ModerationLogEntry[]
}

export interface UsersFilters {
  search?: string
  premium?: boolean
  status?: UserStatusFilter
  realPerson?: RealPersonFilter
  province?: string
  gender?: UserGender
  ageMin?: number
  ageMax?: number
  createdFrom?: string
  createdTo?: string
  lastOnline?: UserLastOnlineFilter
  platform?: UserPlatform
  page?: number
  limit?: number
  sortBy?: UserSortBy
  sortOrder?: UserSortOrder
}

export interface UsersListResponse {
  users: User[]
  pagination: Pagination
}
