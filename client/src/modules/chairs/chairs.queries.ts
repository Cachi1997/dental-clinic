import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { chairSchema, type DraftChair } from '@dental-clinic/shared'
import { request } from '../../lib/api'

const chairsSchema = chairSchema.array()

export const useChairs = () =>
  useQuery({
    queryKey: ['chairs'],
    queryFn: () => request('/chairs', chairsSchema),
  })

// Without an id it creates the chair; with one it updates it.
export const useSaveChair = (id?: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (draft: DraftChair) =>
      id === undefined
        ? request('/chairs', chairSchema, { method: 'POST', body: draft })
        : request(`/chairs/${id}`, chairSchema, { method: 'PUT', body: draft }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['chairs'] }),
  })
}
