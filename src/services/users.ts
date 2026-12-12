import { api } from '@/lib/axios'
import type {
  DeleteUserPhotoDto,
  GrantPremiumDto,
  PremiumActionResponse,
  RevokePremiumDto,
  UserDetail,
  UserPhotosResponse,
  UsersFilters,
  UsersListResponse,
} from '@/types/user'

export type UserStatusAction = 'enable' | 'disable'

export interface UserStatusResponse {
  id: string
  disabledAt: string | null
}

export const usersService = {
  async getAll(filters?: UsersFilters): Promise<UsersListResponse> {
    const params = new URLSearchParams()
    if (filters?.search) params.append('search', filters.search)
    if (filters?.premium !== undefined) params.append('premium', String(filters.premium))
    if (filters?.status) params.append('status', filters.status)
    if (filters?.realPerson) params.append('realPerson', filters.realPerson)
    if (filters?.province) params.append('province', filters.province)
    if (filters?.gender) params.append('gender', filters.gender)
    if (filters?.ageMin !== undefined) params.append('ageMin', String(filters.ageMin))
    if (filters?.ageMax !== undefined) params.append('ageMax', String(filters.ageMax))
    if (filters?.createdFrom) params.append('createdFrom', filters.createdFrom)
    if (filters?.createdTo) params.append('createdTo', filters.createdTo)
    if (filters?.lastOnline) params.append('lastOnline', filters.lastOnline)
    if (filters?.platform) params.append('platform', filters.platform)
    if (filters?.page) params.append('page', String(filters.page))
    if (filters?.limit) params.append('limit', String(filters.limit))
    if (filters?.sortBy) params.append('sortBy', filters.sortBy)
    if (filters?.sortOrder) params.append('sortOrder', filters.sortOrder)
    const response = await api.get<UsersListResponse>(`/admin/users?${params}`)
    return response.data
  },

  async getById(id: string): Promise<UserDetail> {
    const response = await api.get<UserDetail>(`/admin/users/${id}`)
    return response.data
  },

  async setStatus(
    id: string,
    action: UserStatusAction,
    reason?: string,
  ): Promise<UserStatusResponse> {
    const body = action === 'disable' && reason ? { reason } : {}
    const response = await api.post<UserStatusResponse>(`/admin/users/${id}/${action}`, body)
    return response.data
  },

  async grantPremium(id: string, data: GrantPremiumDto): Promise<PremiumActionResponse> {
    const response = await api.post<PremiumActionResponse>(`/admin/users/${id}/premium/grant`, data)
    return response.data
  },

  async revokePremium(id: string, data: RevokePremiumDto): Promise<PremiumActionResponse> {
    const response = await api.post<PremiumActionResponse>(`/admin/users/${id}/premium/revoke`, data)
    return response.data
  },

  async getPhotos(id: string): Promise<UserPhotosResponse> {
    const response = await api.get<UserPhotosResponse>(`/admin/users/${id}/photos`)
    return response.data
  },

  async deletePhoto(id: string, photoId: string, data: DeleteUserPhotoDto): Promise<void> {
    await api.delete(`/admin/users/${id}/photos/${photoId}`, { data })
  },
}
