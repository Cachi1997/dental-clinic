import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { patientSchema } from '@dental-clinic/shared'
import { request } from '../../lib/api'

const patientsSchema = patientSchema.array()

export const usePatients = (search: string) =>
  useQuery({
    queryKey: ['patients', { search }],
    queryFn: () => {
      const query = search ? `?${new URLSearchParams({ search })}` : ''
      return request(`/patients${query}`, patientsSchema)
    },
    // The current list stays on screen while the next search loads.
    placeholderData: keepPreviousData,
  })
