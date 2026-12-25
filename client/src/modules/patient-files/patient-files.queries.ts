import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  patientFileSchema,
  type DraftPatientFile,
  type PatientFile,
  type VoidPatientFile,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'

const keyOf = (patientId: number) => ['patients', patientId, 'files']

export const usePatientFiles = (patientId: number) =>
  useQuery({
    queryKey: keyOf(patientId),
    queryFn: () =>
      request(`/patients/${patientId}/files`, patientFileSchema.array()),
  })

export const useUploadFile = (patientId: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ file, draft }: { file: File; draft: DraftPatientFile }) => {
      const body = new FormData()
      body.set('category', draft.category)
      body.set('takenOn', draft.takenOn)
      body.set('description', draft.description ?? '')
      body.set('file', file)
      return request(`/patients/${patientId}/files`, patientFileSchema, {
        method: 'POST',
        body,
      })
    },
    onSuccess: (file) => {
      queryClient.setQueryData<PatientFile[]>(
        keyOf(patientId),
        (files) => files && [file, ...files],
      )
      // The API knows the order.
      return queryClient.invalidateQueries({ queryKey: keyOf(patientId) })
    },
  })
}

export const useVoidFile = (patientId: number, id: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: VoidPatientFile) =>
      request(`/patients/${patientId}/files/${id}/void`, patientFileSchema, {
        method: 'PUT',
        body,
      }),
    onSuccess: (file) =>
      queryClient.setQueryData<PatientFile[]>(keyOf(patientId), (files) =>
        files?.map((item) => (item.id === id ? file : item)),
      ),
  })
}
