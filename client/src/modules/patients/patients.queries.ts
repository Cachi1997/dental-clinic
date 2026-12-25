import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  overduePageSchema,
  patientAbsencesSchema,
  patientSchema,
  patientsPageSchema,
  type DraftPatient,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'

const absencesSchema = patientAbsencesSchema.array()

export const usePatients = (
  search: string,
  { page = 1, enabled = true } = {},
) =>
  useQuery({
    enabled,
    queryKey: ['patients', { search, page }],
    queryFn: async () => {
      const query = new URLSearchParams({ search, page: String(page) })
      const data = await request(`/patients?${query}`, patientsPageSchema)
      return { ...data, page }
    },
    // The current list stays on screen while the next search or page loads.
    placeholderData: keepPreviousData,
  })

export const usePatient = (id: number, { enabled = true } = {}) =>
  useQuery({
    enabled,
    queryKey: ['patients', id],
    queryFn: () => request(`/patients/${id}`, patientSchema),
  })

// The ones who miss often since a day. The key starts with the appointments,
// because it changes with them.
export const useFrequentAbsences = (from: string) =>
  useQuery({
    queryKey: ['appointments', 'absences', { from }],
    queryFn: () =>
      request(
        `/patients/absences?${new URLSearchParams({ from })}`,
        absencesSchema,
      ),
    placeholderData: keepPreviousData,
  })

// The ones who have not come for some months. The visits are appointments too.
export const useOverduePatients = (months: number, page: number) =>
  useQuery({
    queryKey: ['appointments', 'overdue', { months, page }],
    queryFn: async () => {
      const query = new URLSearchParams({
        months: String(months),
        page: String(page),
      })
      const data = await request(
        `/patients/overdue?${query}`,
        overduePageSchema,
      )
      return { ...data, page }
    },
    placeholderData: keepPreviousData,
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
