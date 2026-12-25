import { z } from 'zod'
import { dateSchema, idSchema } from './common'
import { coverageValues, patientShare, type CoverageValues } from './coverages'
import { paymentSchema } from './payments'
import { patientSchema } from './patients'
import { practitionerSchema } from './practitioners'
import {
  priceSchema,
  procedureQuantitiesSchema,
  procedureSchema,
  type ProcedureQuantity,
} from './procedures'

export const treatmentPlanStatuses = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'COMPLETED',
  // Charged by mistake: it stays on record, but nothing is owed for it.
  'VOIDED',
] as const

export type TreatmentPlanStatus = (typeof treatmentPlanStatuses)[number]

// Prices and coverages are not here: the API copies the current ones.
export const draftTreatmentPlanSchema = z.object({
  patientId: z.int('Elegí un paciente').positive('Elegí un paciente'),
  practitionerId: z
    .int('Elegí un profesional')
    .positive('Elegí un profesional'),
  procedures: procedureQuantitiesSchema.min(1, 'Elegí al menos una prestación'),
})

// A plan is corrected without changing its patient: the coverages are theirs.
export const treatmentPlanRevisionSchema = draftTreatmentPlanSchema.omit({
  patientId: true,
})

// What the patient answers, or back to pending to correct a mistake. A plan is
// completed when its procedures are done, not by choosing it.
export const treatmentPlanAnswerSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED'], 'Elegí un estado válido'),
})

// Each item is a single unit: two fillings are two items, because they can be
// done on different days. The price and the coverage are the ones of the day
// when the plan was made.
export const treatmentPlanItemSchema = z.object({
  id: idSchema,
  procedure: procedureSchema.pick({ id: true, name: true }),
  unitPrice: priceSchema,
  ...coverageValues,
  performedOn: dateSchema.nullable(),
})

export const treatmentPlanSchema = z.object({
  id: idSchema,
  status: z.enum(treatmentPlanStatuses),
  createdOn: dateSchema,
  approvedOn: dateSchema.nullable(),
  rejectedOn: dateSchema.nullable(),
  completedOn: dateSchema.nullable(),
  voidedOn: dateSchema.nullable(),
  patient: patientSchema.pick({ id: true, firstName: true, lastName: true }),
  practitioner: practitionerSchema.pick({
    id: true,
    firstName: true,
    lastName: true,
    licenseNumber: true,
  }),
  items: z.array(treatmentPlanItemSchema),
  payments: z.array(paymentSchema),
})

export type TreatmentPlan = z.infer<typeof treatmentPlanSchema>
export type TreatmentPlanItem = z.infer<typeof treatmentPlanItemSchema>
export type DraftTreatmentPlan = z.infer<typeof draftTreatmentPlanSchema>
export type TreatmentPlanRevision = z.infer<typeof treatmentPlanRevisionSchema>
export type TreatmentPlanAnswer = z.infer<
  typeof treatmentPlanAnswerSchema
>['status']

// Compares the items of a plan with what is chosen when correcting it. The ones
// that stay keep their price and coverage; the added ones take the current.
export const reviseItems = <Item extends { procedure: { id: number } }>(
  items: Item[],
  chosen: ProcedureQuantity[],
) => {
  const missing = new Map(
    chosen.map(({ procedureId, quantity }) => [procedureId, quantity]),
  )
  const kept: Item[] = []
  const removed: Item[] = []
  for (const item of items) {
    const quantity = missing.get(item.procedure.id) ?? 0
    if (quantity > 0) {
      kept.push(item)
      missing.set(item.procedure.id, quantity - 1)
    } else {
      removed.push(item)
    }
  }
  const added = [...missing]
    .filter(([, quantity]) => quantity > 0)
    .map(([procedureId, quantity]) => ({ procedureId, quantity }))
  return { kept, removed, added }
}

// Adding decimals leaves remainders such as 0.30000000000000004.
export const toCents = (value: number) => Math.round(value * 100) / 100

// The totals are never stored: they are the sum of the items.
export const planTotals = (
  items: ({ unitPrice: number } & CoverageValues)[],
) => {
  const price = items.reduce((total, { unitPrice }) => total + unitPrice, 0)
  const patient = items.reduce(
    (total, item) => total + patientShare(item.unitPrice, item),
    0,
  )
  return {
    price: toCents(price),
    covered: toCents(price - patient),
    patient: toCents(patient),
  }
}

// Nothing is owed for a plan that the patient has not accepted.
export const hasDebt = ({ status }: Pick<TreatmentPlan, 'status'>) =>
  status === 'APPROVED' || status === 'COMPLETED'

// The balance is never stored either: it is what the patient pays for the items
// minus their payments.
export const planBalance = ({
  items,
  payments,
}: Pick<TreatmentPlan, 'items' | 'payments'>) => {
  const paid = payments
    .filter(({ voidedOn }) => voidedOn === null)
    .reduce((total, { amount }) => total + amount, 0)
  return {
    paid: toCents(paid),
    due: toCents(planTotals(items).patient - paid),
  }
}

// What the patient owes for the work that is already done. Their payments go
// first to that work, and what is left of them to the rest of the plan.
export const performedDebt = ({
  items,
  payments,
}: Pick<TreatmentPlan, 'items' | 'payments'>) => {
  const performed = items.filter(({ performedOn }) => performedOn !== null)
  const { paid } = planBalance({ items, payments })
  return Math.max(0, toCents(planTotals(performed).patient - paid))
}

// What a patient owes for all their plans.
export const totalDebt = (
  plans: Pick<TreatmentPlan, 'status' | 'items' | 'payments'>[],
) =>
  toCents(
    plans
      .filter(hasDebt)
      .reduce((total, plan) => total + planBalance(plan).due, 0),
  )
