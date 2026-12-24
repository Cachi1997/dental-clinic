import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { procedureSchema, type DraftProcedure } from '@dental-clinic/shared'
import { request } from '../../lib/api'

const proceduresSchema = procedureSchema.array()

export const useProcedures = () =>
  useQuery({
    queryKey: ['procedures'],
    queryFn: () => request('/procedures', proceduresSchema),
  })

// Without an id it creates the procedure; with one it updates it.
export const useSaveProcedure = (id?: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (draft: DraftProcedure) =>
      id === undefined
        ? request('/procedures', procedureSchema, {
            method: 'POST',
            body: draft,
          })
        : request(`/procedures/${id}`, procedureSchema, {
            method: 'PUT',
            body: draft,
          }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['procedures'] }),
  })
}
