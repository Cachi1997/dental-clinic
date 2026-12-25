import { z } from 'zod'
import { today } from './clinic-time'
import {
  dateSchema,
  idSchema,
  momentSchema,
  optionalText,
  requiredText,
} from './common'
import { practitionerSchema } from './practitioners'

export const fileCategories = [
  'RADIOGRAPH',
  'PHOTO',
  'CONSENT',
  'OTHER',
] as const

export type FileCategory = (typeof fileCategories)[number]

// Only what every browser can show, and that cannot run code when it is opened.
export const fileTypes = ['image/jpeg', 'image/png', 'application/pdf'] as const

export type FileType = (typeof fileTypes)[number]

const MAX_FILE_MB = 15

export const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024

// The client looks at them before sending the file, and the API again.
export const fileMessages = {
  missing: 'Elegí un archivo',
  empty: 'El archivo está vacío',
  tooBig: `El archivo no puede pesar más de ${MAX_FILE_MB} MB`,
  wrongType: 'El archivo tiene que ser una imagen JPG o PNG, o un PDF',
}

const fileFields = z.object({
  category: z.enum(fileCategories, 'Elegí qué es'),
  // When it was made, which can be long before it is uploaded.
  takenOn: dateSchema,
  description: optionalText,
})

// What goes with the file.
export const draftPatientFileSchema = fileFields.extend({
  takenOn: dateSchema.refine(
    (date) => date <= today(),
    'La fecha no puede ser futura',
  ),
})

export const voidPatientFileSchema = z.object({
  reason: requiredText('Ingresá el motivo'),
})

// A file of a patient, without its content. It is part of the clinical history,
// so it is never deleted: one uploaded by mistake is voided, with the reason.
export const patientFileSchema = fileFields.extend({
  id: idSchema,
  name: z.string(),
  type: z.enum(fileTypes),
  size: z.int().positive(),
  uploadedAt: momentSchema('Fecha inválida'),
  practitioner: practitionerSchema.pick({
    id: true,
    firstName: true,
    lastName: true,
  }),
  voided: z.object({ on: dateSchema, reason: z.string() }).nullable(),
})

export type PatientFile = z.infer<typeof patientFileSchema>
export type DraftPatientFile = z.infer<typeof draftPatientFileSchema>
export type VoidPatientFile = z.infer<typeof voidPatientFileSchema>
