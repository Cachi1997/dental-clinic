import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  clinicalNoteSchema,
  type ClinicalNoteCorrection,
  type DraftClinicalNote,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'

const clinicalNotesSchema = clinicalNoteSchema.array()

const keyOf = (patientId: number) => ['patients', patientId, 'clinical-notes']

export const useClinicalNotes = (patientId: number) =>
  useQuery({
    queryKey: keyOf(patientId),
    queryFn: () =>
      request(`/patients/${patientId}/clinical-notes`, clinicalNotesSchema),
  })

// Without an id it adds a note; with one it corrects that note.
export const useSaveClinicalNote = (patientId: number, correctsId?: number) => {
  const queryClient = useQueryClient()
  const url = `/patients/${patientId}/clinical-notes`
  return useMutation({
    mutationFn: (note: DraftClinicalNote | ClinicalNoteCorrection) =>
      request(
        correctsId === undefined ? url : `${url}/${correctsId}/corrections`,
        clinicalNoteSchema,
        { method: 'POST', body: note },
      ),
    // Also after an error: somebody else may have corrected it. A note can
    // complete a treatment plan too.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: keyOf(patientId) }),
        queryClient.invalidateQueries({ queryKey: ['treatment-plans'] }),
      ]),
  })
}
