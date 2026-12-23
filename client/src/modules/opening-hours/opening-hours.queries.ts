import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { openingHoursSchema, type OpeningHours } from '@dental-clinic/shared'
import { request } from '../../lib/api'

const queryKey = ['opening-hours']

export const useOpeningHours = () =>
  useQuery({
    queryKey,
    queryFn: () => request('/opening-hours', openingHoursSchema),
  })

export const useSaveOpeningHours = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (hours: OpeningHours) =>
      request('/opening-hours', openingHoursSchema, {
        method: 'PUT',
        body: hours,
      }),
    // The response is the whole week, so there is no need to ask for it again.
    onSuccess: (saved) => queryClient.setQueryData(queryKey, saved),
  })
}
