import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  toothRecordSchema,
  type DraftToothRecords,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'

const toothRecordsSchema = toothRecordSchema.array()

const keyOf = (patientId: number) => ['patients', patientId, 'tooth-records']

export const useToothRecords = (patientId: number) =>
  useQuery({
    queryKey: keyOf(patientId),
    queryFn: () =>
      request(`/patients/${patientId}/tooth-records`, toothRecordsSchema),
  })

export const useSaveToothRecords = (patientId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (records: DraftToothRecords['records']) =>
      request(`/patients/${patientId}/tooth-records`, toothRecordsSchema, {
        method: 'POST',
        body: { records },
      }),
    // The answer has all the records of the patient.
    onSuccess: (records) => queryClient.setQueryData(keyOf(patientId), records),
  })
}
