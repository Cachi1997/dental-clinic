import { z } from 'zod'
import { today } from './clinic-time'
import {
  idSchema,
  optionalDate,
  optionalId,
  optionalText,
  requiredText,
} from './common'
import { documentFields, hasValidDocument, invalidDocument } from './documents'
import { requiredPhone } from './phone'

// Fields shared by the create/update payload and the API response.
const patientFields = z.object({
  firstName: requiredText('El nombre es obligatorio'),
  lastName: requiredText('El apellido es obligatorio'),
  ...documentFields,
  birthDate: optionalDate,
  phone: requiredText('El teléfono es obligatorio'),
  email: optionalText.pipe(z.email('El email no es válido').nullable()),
  address: optionalText,
  insurancePlanId: optionalId,
  memberNumber: optionalText,
  guardian: optionalText,
  alert: optionalText,
})

// Stricter than the response: a patient saved before these rules can still be
// read, and has to be corrected only when it is edited.
export const draftPatientSchema = patientFields
  .extend({
    phone: requiredPhone,
    birthDate: optionalDate.refine((date) => date === null || date <= today(), {
      message: 'La fecha de nacimiento no puede ser futura',
    }),
  })
  .refine(hasValidDocument, invalidDocument)
  .refine(
    (patient) =>
      patient.insurancePlanId === null || patient.memberNumber !== null,
    {
      message: 'El número de afiliado es obligatorio si el paciente tiene plan',
      path: ['memberNumber'],
    },
  )

// The plan with its insurer comes resolved in the response, so a list of
// patients can show it without asking for each plan.
export const patientSchema = patientFields.extend({
  id: idSchema,
  insurancePlan: z
    .object({
      code: z.string(),
      insurer: z.object({ id: idSchema, name: z.string() }),
    })
    .nullable(),
})

export const PATIENTS_PER_PAGE = 20

export const patientsPageSchema = z.object({
  patients: z.array(patientSchema),
  // Of all the pages.
  total: z.int().nonnegative(),
})

export type PatientsPage = z.infer<typeof patientsPageSchema>
export type Patient = z.infer<typeof patientSchema>
export type DraftPatient = z.infer<typeof draftPatientSchema>
