import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  patientCoveragesSchema,
  treatmentPlanSchema,
  type DraftTreatmentPlan,
  type TreatmentPlanAnswer,
  type TreatmentPlanRevision,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'

const treatmentPlansSchema = treatmentPlanSchema.array()

// All of them, or the ones of a patient.
export const useTreatmentPlans = (patientId?: number) =>
  useQuery({
    queryKey: ['treatment-plans', { patientId }],
    queryFn: () => {
      const query = patientId === undefined ? '' : `?patientId=${patientId}`
      return request(`/treatment-plans${query}`, treatmentPlansSchema)
    },
  })

export const useTreatmentPlan = (id: number) =>
  useQuery({
    queryKey: ['treatment-plans', id],
    queryFn: () => request(`/treatment-plans/${id}`, treatmentPlanSchema),
  })

// What the plan of the patient covers today. It waits until there is a patient.
export const usePatientCoverages = (patientId?: number) =>
  useQuery({
    enabled: patientId !== undefined,
    queryKey: ['patients', patientId, 'coverages'],
    queryFn: () =>
      request(`/patients/${patientId}/coverages`, patientCoveragesSchema),
  })

export const useInvalidateTreatmentPlans = () => {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['treatment-plans'] })
}

export const useCreateTreatmentPlan = () =>
  useMutation({
    mutationFn: (draft: DraftTreatmentPlan) =>
      request('/treatment-plans', treatmentPlanSchema, {
        method: 'POST',
        body: draft,
      }),
    onSuccess: useInvalidateTreatmentPlans(),
  })

export const useReviseTreatmentPlan = (id: number) =>
  useMutation({
    mutationFn: (revision: TreatmentPlanRevision) =>
      request(`/treatment-plans/${id}`, treatmentPlanSchema, {
        method: 'PUT',
        body: revision,
      }),
    onSuccess: useInvalidateTreatmentPlans(),
  })

export const useVoidTreatmentPlan = (id: number) =>
  useMutation({
    mutationFn: () =>
      request(`/treatment-plans/${id}/void`, treatmentPlanSchema, {
        method: 'PUT',
      }),
    onSettled: useInvalidateTreatmentPlans(),
  })

export const useAnswerTreatmentPlan = (id: number) =>
  useMutation({
    mutationFn: (status: TreatmentPlanAnswer) =>
      request(`/treatment-plans/${id}/status`, treatmentPlanSchema, {
        method: 'PUT',
        body: { status },
      }),
    // Also after an error: somebody else may have answered it.
    onSettled: useInvalidateTreatmentPlans(),
  })
