import { z } from 'zod'
import { dateSchema, idSchema } from './common'
import { coverageValues, patientShare, type CoverageValues } from './coverages'
import { patientSchema } from './patients'
import { practitionerSchema } from './practitioners'
import {
  priceSchema,
  procedureQuantitiesSchema,
  procedureSchema,
} from './procedures'

export const treatmentPlanStatuses = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'COMPLETED',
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
  patient: patientSchema.pick({ id: true, firstName: true, lastName: true }),
  practitioner: practitionerSchema.pick({
    id: true,
    firstName: true,
    lastName: true,
  }),
  items: z.array(treatmentPlanItemSchema),
})

export type TreatmentPlan = z.infer<typeof treatmentPlanSchema>
export type TreatmentPlanItem = z.infer<typeof treatmentPlanItemSchema>
export type DraftTreatmentPlan = z.infer<typeof draftTreatmentPlanSchema>
export type TreatmentPlanAnswer = z.infer<
  typeof treatmentPlanAnswerSchema
>['status']

// Adding decimals leaves remainders such as 0.30000000000000004.
const toCents = (value: number) => Math.round(value * 100) / 100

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
