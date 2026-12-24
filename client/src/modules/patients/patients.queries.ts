import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { patientSchema, type DraftPatient } from '@dental-clinic/shared'
import { request } from '../../lib/api'

const patientsSchema = patientSchema.array()

export const usePatients = (search: string, { enabled = true } = {}) =>
  useQuery({
    enabled,
    queryKey: ['patients', { search }],
    queryFn: () => {
      const query = search ? `?${new URLSearchParams({ search })}` : ''
      return request(`/patients${query}`, patientsSchema)
    },
    // The current list stays on screen while the next search loads.
    placeholderData: keepPreviousData,
  })

export const usePatient = (id: number, { enabled = true } = {}) =>
  useQuery({
    enabled,
    queryKey: ['patients', id],
    queryFn: () => request(`/patients/${id}`, patientSchema),
  })

// Without an id it creates the patient; with one it updates it.
export const useSavePatient = (id?: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (draft: DraftPatient) =>
      id === undefined
        ? request('/patients', patientSchema, { method: 'POST', body: draft })
        : request(`/patients/${id}`, patientSchema, {
            method: 'PUT',
            body: draft,
          }),
    onSuccess: () => {
      // Appointments and treatment plans show the name of the patient.
      void queryClient.invalidateQueries({ queryKey: ['appointments'] })
      void queryClient.invalidateQueries({ queryKey: ['treatment-plans'] })
      return queryClient.invalidateQueries({ queryKey: ['patients'] })
    },
  })
}
