import { z } from 'zod'
import { today } from './clinic-time'
import { dateSchema, idSchema, optionalText } from './common'
import { insurancePlanSchema } from './insurers'
import { patientSchema } from './patients'
import { moneySchema, procedureSchema } from './procedures'

const INVALID_AMOUNT = 'Ingresá un monto válido, por ejemplo 25.000'

// Rejecting an item is paying nothing for it.
const amountSchema = moneySchema(INVALID_AMOUNT).min(0, INVALID_AMOUNT)

// An item of a treatment plan that is done and that its insurer has to pay.
const coveredItem = {
  treatmentPlanItemId: idSchema,
  treatmentPlanId: idSchema,
  performedOn: dateSchema.nullable(),
  procedure: procedureSchema.pick({ id: true, name: true }),
  patient: patientSchema.pick({ id: true, firstName: true, lastName: true }),
  insurancePlan: insurancePlanSchema.pick({ id: true, code: true }),
}

// What an insurer still owes for an item.
export const insurerClaimSchema = z.object({
  ...coveredItem,
  performedOn: dateSchema,
  covered: z.number().positive(),
  paid: z.number().nonnegative(),
  // It paid less, or nothing, and the clinic did not accept the difference.
  isDisputed: z.boolean(),
})

export const draftInsurerPaymentSchema = z.object({
  paidOn: dateSchema.refine(
    (date) => date <= today(),
    'La fecha del pago no puede ser futura',
  ),
  // The number that the insurer gives to its payment.
  reference: optionalText,
  items: z
    .array(
      z.object({
        treatmentPlanItemId: idSchema,
        amount: amountSchema,
        // The clinic does not claim what is left.
        isFinal: z.boolean('Indicá si se reclama la diferencia'),
      }),
      'Elegí los trabajos',
    )
    .min(1, 'Elegí al menos un trabajo')
    .refine(
      (items) =>
        new Set(items.map((item) => item.treatmentPlanItemId)).size ===
        items.length,
      'Hay un trabajo repetido',
    ),
})

// Its total is not stored: it is the sum of the items. One entered by mistake
// is voided, as the payments of the patients.
export const insurerPaymentSchema = z.object({
  id: idSchema,
  paidOn: dateSchema,
  reference: z.string().nullable(),
  voidedOn: dateSchema.nullable(),
  items: z.array(
    z.object({ ...coveredItem, amount: amountSchema, isFinal: z.boolean() }),
  ),
})

const amountOwed = z.object({
  count: z.int().nonnegative(),
  total: z.number().nonnegative(),
})

export const insurerBalanceSchema = z.object({
  insurerId: idSchema,
  // What it has not answered yet.
  waiting: amountOwed,
  // What it did not pay completely.
  disputed: amountOwed,
})

export type InsurerClaim = z.infer<typeof insurerClaimSchema>
export type DraftInsurerPayment = z.infer<typeof draftInsurerPaymentSchema>
export type InsurerPayment = z.infer<typeof insurerPaymentSchema>
export type InsurerBalance = z.infer<typeof insurerBalanceSchema>
