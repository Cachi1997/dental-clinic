import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  coverageSchema,
  insurancePlanSchema,
  insurerSchema,
  type DraftCoverages,
  type DraftInsurancePlan,
  type DraftInsurer,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'

const insurersSchema = insurerSchema.array()
const plansSchema = insurancePlanSchema.array()
const coveragesSchema = coverageSchema.array()

export const useInsurers = () =>
  useQuery({
    queryKey: ['insurers'],
    queryFn: () => request('/insurers', insurersSchema),
  })

export const useInsurer = (id: number) =>
  useQuery({
    queryKey: ['insurers', id],
    queryFn: () => request(`/insurers/${id}`, insurerSchema),
  })

export const usePlans = (insurerId: number) =>
  useQuery({
    queryKey: ['insurers', insurerId, 'plans'],
    queryFn: () => request(`/insurers/${insurerId}/plans`, plansSchema),
  })

export const usePlan = (insurerId: number, planId: number) =>
  useQuery({
    queryKey: ['insurers', insurerId, 'plans', planId],
    queryFn: () =>
      request(`/insurers/${insurerId}/plans/${planId}`, insurancePlanSchema),
  })

export const useCoverages = (insurerId: number, planId: number) =>
  useQuery({
    queryKey: ['insurers', insurerId, 'plans', planId, 'coverages'],
    queryFn: () =>
      request(
        `/insurers/${insurerId}/plans/${planId}/coverages`,
        coveragesSchema,
      ),
  })

// ['insurers'] also covers every key that starts with it: each insurer and its
// plans. Patients are included because they show their insurer and plan.
const useInvalidateInsurers = () => {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['patients'] })
    return queryClient.invalidateQueries({ queryKey: ['insurers'] })
  }
}

// Without an id it creates the insurer; with one it updates it.
export const useSaveInsurer = (id?: number) =>
  useMutation({
    mutationFn: (draft: DraftInsurer) =>
      id === undefined
        ? request('/insurers', insurerSchema, { method: 'POST', body: draft })
        : request(`/insurers/${id}`, insurerSchema, {
            method: 'PUT',
            body: draft,
          }),
    onSuccess: useInvalidateInsurers(),
  })

export const useSavePlan = (insurerId: number, planId?: number) =>
  useMutation({
    mutationFn: (draft: DraftInsurancePlan) => {
      const url = `/insurers/${insurerId}/plans`
      return planId === undefined
        ? request(url, insurancePlanSchema, { method: 'POST', body: draft })
        : request(`${url}/${planId}`, insurancePlanSchema, {
            method: 'PUT',
            body: draft,
          })
    },
    onSuccess: useInvalidateInsurers(),
  })

export const useSaveCoverages = (insurerId: number, planId: number) =>
  useMutation({
    mutationFn: (draft: DraftCoverages) =>
      request(
        `/insurers/${insurerId}/plans/${planId}/coverages`,
        coveragesSchema,
        { method: 'PUT', body: draft },
      ),
    onSuccess: useInvalidateInsurers(),
  })
