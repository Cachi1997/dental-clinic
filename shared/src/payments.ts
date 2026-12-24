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

// A procedure that is done and paid at once, without a treatment plan before.
// The amount is what the screen said that the patient pays: the API calculates
// it again, and does not charge if the price has changed since.
export const singleVisitSchema = paymentFields
  .pick({ amount: true, method: true })
  .extend({
    patientId: z.int('Elegí un paciente').positive('Elegí un paciente'),
    practitionerId: z
      .int('Elegí un profesional')
      .positive('Elegí un profesional'),
    procedureId: z.int('Elegí la prestación').positive('Elegí la prestación'),
  })

export type SingleVisit = z.infer<typeof singleVisitSchema>

// What a patient pays of a treatment plan. One entered by mistake is not
// changed or deleted: it is voided, so it stays on record but does not count.
export const paymentSchema = paymentFields.extend({
  id: idSchema,
  voidedOn: dateSchema.nullable(),
})

export type Payment = z.infer<typeof paymentSchema>
export type DraftPayment = z.infer<typeof draftPaymentSchema>
