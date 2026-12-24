import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  treatmentPlanSchema,
  type DraftPayment,
  type SingleVisit,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'
import { useInvalidateTreatmentPlans } from '../treatment-plans/treatment-plans.queries'

export const useCreatePayment = (treatmentPlanId: number) =>
  useMutation({
    mutationFn: (draft: DraftPayment) =>
      request(
        `/treatment-plans/${treatmentPlanId}/payments`,
        treatmentPlanSchema,
        { method: 'POST', body: draft },
      ),
    // Also after an error: the balance may have changed somewhere else.
    onSettled: useInvalidateTreatmentPlans(),
  })

export const useChargeSingleVisit = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (visit: SingleVisit) =>
      request('/treatment-plans/single-visits', treatmentPlanSchema, {
        method: 'POST',
        body: visit,
      }),
    onSuccess: useInvalidateTreatmentPlans(),
    // The price or the coverage may have changed, so the form shows the new
    // amount before trying again.
    onError: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['procedures'] }),
        queryClient.invalidateQueries({ queryKey: ['patients'] }),
      ]),
  })
}

export const useVoidPayment = (treatmentPlanId: number, id: number) =>
  useMutation({
    mutationFn: () =>
      request(
        `/treatment-plans/${treatmentPlanId}/payments/${id}/void`,
        treatmentPlanSchema,
        { method: 'PUT' },
      ),
    onSettled: useInvalidateTreatmentPlans(),
  })
