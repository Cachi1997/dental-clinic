import { z } from 'zod'
import { today } from './clinic-time'
import { dateSchema, idSchema } from './common'
import { moneySchema } from './procedures'

export const paymentMethods = [
  'CASH',
  'TRANSFER',
  'DEBIT_CARD',
  'CREDIT_CARD',
  'DIGITAL_WALLET',
] as const

export type PaymentMethod = (typeof paymentMethods)[number]

const paymentFields = z.object({
  amount: moneySchema('Ingresá un monto válido, por ejemplo 25.000').positive(
    'El monto tiene que ser mayor que 0',
  ),
  method: z.enum(paymentMethods, 'Elegí el medio de pago'),
  paidOn: dateSchema,
})

export const draftPaymentSchema = paymentFields.extend({
  paidOn: dateSchema.refine(
    (date) => date <= today(),
    'La fecha del pago no puede ser futura',
  ),
})

// What a patient pays of a treatment plan. One entered by mistake is not
// changed or deleted: it is voided, so it stays on record but does not count.
export const paymentSchema = paymentFields.extend({
  id: idSchema,
  voidedOn: dateSchema.nullable(),
})

export type Payment = z.infer<typeof paymentSchema>
export type DraftPayment = z.infer<typeof draftPaymentSchema>
