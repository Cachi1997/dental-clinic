import { z } from 'zod'
import { idSchema } from './common'
import { priceSchema, procedureSchema } from './procedures'

const INVALID_PERCENTAGE = 'El porcentaje tiene que ser entre 0 y 100'
const INVALID_AMOUNT = 'El monto tiene que ser mayor que 0'

// What a plan pays for a procedure: a percentage of its price or a fixed
// amount, never both. A procedure that the plan does not cover has no coverage.
export const coverageValues = {
  coveragePercentage: z
    .number(INVALID_PERCENTAGE)
    .min(0, INVALID_PERCENTAGE)
    .max(100, INVALID_PERCENTAGE)
    .multipleOf(0.01, INVALID_PERCENTAGE)
    .nullable(),
  coverageAmount: priceSchema.positive(INVALID_AMOUNT).nullable(),
}

const draftCoverageSchema = z
  .object({
    procedureId: z.int('Elegí la prestación').positive('Elegí la prestación'),
    ...coverageValues,
  })
  .refine(
    ({ coveragePercentage, coverageAmount }) =>
      (coveragePercentage === null) !== (coverageAmount === null),
    {
      message: 'Indicá un porcentaje o un monto, pero no los dos',
      path: ['coveragePercentage'],
    },
  )

// All the coverages of a plan are saved together.
export const draftCoveragesSchema = z.object({
  coverages: z
    .array(draftCoverageSchema, 'Indicá las coberturas')
    .refine(
      (items) =>
        new Set(items.map(({ procedureId }) => procedureId)).size ===
        items.length,
      'Hay una prestación repetida',
    ),
})

export const coverageSchema = z.object({
  procedure: procedureSchema.pick({ id: true, name: true }),
  ...coverageValues,
})

// What the plan of a patient covers today. Nothing without a plan, or when the
// insurer has no agreement with the clinic.
export const patientCoveragesSchema = z.object({
  insurancePlan: z
    .object({
      id: idSchema,
      code: z.string(),
      insurer: z.object({ name: z.string(), hasAgreement: z.boolean() }),
    })
    .nullable(),
  coverages: z.array(coverageSchema),
})

export type PatientCoverages = z.infer<typeof patientCoveragesSchema>
export type Coverage = z.infer<typeof coverageSchema>
export type CoverageValues = Pick<
  Coverage,
  'coveragePercentage' | 'coverageAmount'
>
export type DraftCoverages = z.infer<typeof draftCoveragesSchema>

// What the patient pays for a procedure. A coverage above the price leaves it
// at 0: the patient does not receive the difference.
export const patientShare = (
  price: number,
  { coveragePercentage, coverageAmount }: CoverageValues,
) => {
  const covered = coverageAmount ?? (price * (coveragePercentage ?? 0)) / 100
  return Math.max(0, Math.round((price - covered) * 100) / 100)
}

// What the insurer pays: the rest of the price.
export const insurerShare = (price: number, coverage: CoverageValues) =>
  Math.round((price - patientShare(price, coverage)) * 100) / 100
