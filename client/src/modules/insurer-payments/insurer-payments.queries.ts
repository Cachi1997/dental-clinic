import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  insurerBalanceSchema,
  insurerClaimSchema,
  insurerPaymentSchema,
  type DraftInsurerPayment,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'

const balancesSchema = insurerBalanceSchema.array()
const claimsSchema = insurerClaimSchema.array()
const paymentsSchema = insurerPaymentSchema.array()

export const useInsurerBalances = () =>
  useQuery({
    queryKey: ['insurers', 'balances'],
    queryFn: () => request('/insurers/balances', balancesSchema),
  })

export const useInsurerClaims = (insurerId: number) =>
  useQuery({
    queryKey: ['insurers', insurerId, 'claims'],
    queryFn: () => request(`/insurers/${insurerId}/claims`, claimsSchema),
  })

export const useInsurerPayments = (insurerId: number) =>
  useQuery({
    queryKey: ['insurers', insurerId, 'payments'],
    queryFn: () => request(`/insurers/${insurerId}/payments`, paymentsSchema),
  })

// Also after an error: what it owes may have changed somewhere else.
const useInvalidateInsurers = () => {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['insurers'] })
}

export const useCreateInsurerPayment = (insurerId: number) =>
  useMutation({
    mutationFn: (draft: DraftInsurerPayment) =>
      request(`/insurers/${insurerId}/payments`, insurerPaymentSchema, {
        method: 'POST',
        body: draft,
      }),
    onSettled: useInvalidateInsurers(),
  })

export const useVoidInsurerPayment = (insurerId: number, id: number) =>
  useMutation({
    mutationFn: () =>
      request(
        `/insurers/${insurerId}/payments/${id}/void`,
        insurerPaymentSchema,
        { method: 'PUT' },
      ),
    onSettled: useInvalidateInsurers(),
  })
