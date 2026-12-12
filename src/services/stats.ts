import { api } from '@/lib/axios'
import type { StatsResponse } from '@/types/stats'

export const statsService = {
  async get(params: { from?: string; to?: string }): Promise<StatsResponse> {
    const query = new URLSearchParams()
    if (params.from) query.append('from', params.from)
    if (params.to) query.append('to', params.to)
    const response = await api.get<StatsResponse>(`/admin/stats?${query}`)
    return response.data
  },

  async refresh(): Promise<{ computedAt: string }> {
    const response = await api.post<{ computedAt: string }>('/admin/stats/refresh')
    return response.data
  },
}
