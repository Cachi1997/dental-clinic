import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  practitionerSchema,
  type DraftPractitioner,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'

const practitionersSchema = practitionerSchema.array()

export const usePractitioners = () =>
  useQuery({
    queryKey: ['practitioners'],
    queryFn: () => request('/practitioners', practitionersSchema),
  })

// Without an id it creates the practitioner; with one it updates it.
export const useSavePractitioner = (id?: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (draft: DraftPractitioner) =>
      id === undefined
        ? request('/practitioners', practitionerSchema, {
            method: 'POST',
            body: draft,
          })
        : request(`/practitioners/${id}`, practitionerSchema, {
            method: 'PUT',
            body: draft,
          }),
    onSuccess: () => {
      // Appointments show the name of the practitioner.
      void queryClient.invalidateQueries({ queryKey: ['appointments'] })
      return queryClient.invalidateQueries({ queryKey: ['practitioners'] })
    },
  })
}
