import { useMutation } from '@tanstack/react-query'
import { treatmentPlanSchema, type DraftPayment } from '@dental-clinic/shared'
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
