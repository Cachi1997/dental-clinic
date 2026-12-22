import { z } from 'zod'
import {
  documentTypes,
  idSchema,
  optionalDate,
  optionalId,
  optionalText,
  requiredText,
} from './common'
import { requiredPhone } from './phone'

const DOCUMENT_NUMBER_REQUIRED = 'El número de documento es obligatorio'

// Today in Argentina as 'YYYY-MM-DD', also when the server runs in UTC. The
// Swedish locale writes dates in that format.
const today = () =>
  new Date().toLocaleDateString('sv-SE', {
    timeZone: 'America/Argentina/Buenos_Aires',
  })

// Fields shared by the create/update payload and the API response.
const patientFields = z.object({
  firstName: requiredText('El nombre es obligatorio'),
  lastName: requiredText('El apellido es obligatorio'),
  documentType: z.enum(documentTypes, 'Elegí un tipo de documento válido'),
  // Dots and spaces are dropped and letters uppercased, so "30.123.456" is
  // stored as "30123456" and the passport "aab123" as "AAB123". The unique
  // index can then catch duplicates written in different ways.
  documentNumber: z
    .string(DOCUMENT_NUMBER_REQUIRED)
    .transform((value) => value.replace(/[.\s]/g, '').toUpperCase())
    .pipe(z.string().min(1, DOCUMENT_NUMBER_REQUIRED)),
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
  .refine(
    (patient) =>
      patient.documentType !== 'DNI' || /^\d+$/.test(patient.documentNumber),
    { message: 'El DNI solo puede tener números', path: ['documentNumber'] },
  )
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

export type Patient = z.infer<typeof patientSchema>
export type DraftPatient = z.infer<typeof draftPatientSchema>
