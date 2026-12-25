import { z } from 'zod'
import { dateSchema } from './common'
import { patientSchema } from './patients'

// A patient who has not come for months and has no appointment ahead.
export const overduePatientSchema = z.object({
  patient: patientSchema.pick({
    id: true,
    firstName: true,
    lastName: true,
    phone: true,
    guardian: true,
  }),
  lastVisitOn: dateSchema,
})

export const overduePageSchema = z.object({
  patients: z.array(overduePatientSchema),
  // Of all the pages.
  total: z.int().nonnegative(),
})

export type OverduePatient = z.infer<typeof overduePatientSchema>
export type OverduePage = z.infer<typeof overduePageSchema>
