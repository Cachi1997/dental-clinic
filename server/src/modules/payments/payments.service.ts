import {
  hasDebt,
  planBalance,
  today,
  type DraftPayment,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import {
  findTreatmentPlan,
  lockTreatmentPlan,
  type SaveTreatmentPlanResult,
} from '../treatment-plans/treatment-plans.service'

export type PaymentFailure =
  'not_found' | 'payment_not_found' | 'not_approved' | 'over_balance'

// The whole plan is returned, because its balance changes too.
export type SavePaymentResult =
  | Extract<SaveTreatmentPlanResult, { ok: true }>
  | { ok: false; reason: PaymentFailure }

export const createPayment = (
  treatmentPlanId: number,
  { amount, method, paidOn }: DraftPayment,
): Promise<SavePaymentResult> =>
  prisma.$transaction(async (tx) => {
    // Two payments at the same time could go over the balance together.
    await lockTreatmentPlan(tx, treatmentPlanId)
    const plan = await findTreatmentPlan(treatmentPlanId, tx)
    if (!plan) return { ok: false, reason: 'not_found' }
    if (!hasDebt(plan)) return { ok: false, reason: 'not_approved' }
    if (amount > planBalance(plan).due) {
      return { ok: false, reason: 'over_balance' }
    }

    await tx.payment.create({
      data: { treatmentPlanId, amount, method, paidOn: new Date(paidOn) },
    })
    const treatmentPlan = (await findTreatmentPlan(treatmentPlanId, tx))!
    return { ok: true, treatmentPlan }
  })

export const voidPayment = async (
  treatmentPlanId: number,
  id: number,
): Promise<SavePaymentResult> => {
  // Voiding it twice keeps the first date.
  await prisma.payment.updateMany({
    where: { id, treatmentPlanId, voidedOn: null },
    data: { voidedOn: new Date(today()) },
  })
  const treatmentPlan = await findTreatmentPlan(treatmentPlanId)
  if (!treatmentPlan) return { ok: false, reason: 'not_found' }
  if (!treatmentPlan.payments.some((payment) => payment.id === id)) {
    return { ok: false, reason: 'payment_not_found' }
  }
  return { ok: true, treatmentPlan }
}
