import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { statsService } from '@/services/stats'

const QUERY_KEY = 'stats'

export function useStats(params: { from?: string; to?: string }) {
  return useQuery({
    queryKey: [QUERY_KEY, params],
    queryFn: () => statsService.get(params),
  })
}

export function useRefreshStats() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => statsService.refresh(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QUERY_KEY] }),
  })
}
