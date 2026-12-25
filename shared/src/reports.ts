import { z } from 'zod'
import { appointmentStatuses } from './appointments'
import { idSchema } from './common'
import { patientSchema } from './patients'
import { paymentMethods } from './payments'

export const monthSchema = z
  .string()
  .regex(/^20\d{2}-(0[1-9]|1[0-2])$/, 'El mes debe tener el formato AAAA-MM')

const count = z.int().nonnegative()

export const monthlyReportSchema = z.object({
  // The procedures done in the month, with the prices of their plans. What the
  // insurance covers is not paid by the patient.
  performed: z.object({
    count,
    price: z.number(),
    covered: z.number(),
    patient: z.number(),
  }),
  // The payments of the patients in the month, whenever the work was done.
  collected: z.object({
    total: z.number(),
    byMethod: z.array(
      z.object({ method: z.enum(paymentMethods), count, total: z.number() }),
    ),
  }),
  // What the insurers paid in the month, also whenever the work was done.
  collectedFromInsurers: z.object({ count, total: z.number() }),
  appointments: z.record(z.enum(appointmentStatuses), count),
  // From the one that was done the most.
  procedures: z.array(
    z.object({ id: idSchema, name: z.string(), count, price: z.number() }),
  ),
})

export type MonthlyReport = z.infer<typeof monthlyReportSchema>

// How much a patient owes today, for all their treatment plans.
export const patientDebtSchema = z.object({
  patient: patientSchema.pick({
    id: true,
    firstName: true,
    lastName: true,
    phone: true,
  }),
  total: z.number().positive(),
  // The part of the total for work that is already done.
  performed: z.number().nonnegative(),
})

export type PatientDebt = z.infer<typeof patientDebtSchema>
