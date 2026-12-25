import { z } from 'zod'
import { patientSchema } from './patients'

// How many times a patient has to miss to be in the list of the ones who do it
// often. Missing once can happen to anybody.
export const FREQUENT_ABSENCES = 2

// Only the appointments that the patient missed without a word: the cancelled
// ones do not count.
export const patientAbsencesSchema = z.object({
  patient: patientSchema.pick({
    id: true,
    firstName: true,
    lastName: true,
    phone: true,
  }),
  missed: z.int().positive(),
  attended: z.int().nonnegative(),
  lastMissedAt: z.iso.datetime(),
})

export type PatientAbsences = z.infer<typeof patientAbsencesSchema>
