import { z } from 'zod'
import {
  idSchema,
  momentSchema,
  optionalId,
  optionalText,
  requiredText,
} from './common'
import { practitionerSchema } from './practitioners'
import { procedureSchema } from './procedures'
import { teeth } from './teeth'

const INVALID_TOOTH = 'Elegí una pieza válida'

// Who writes it and when are not here: the API takes them from the session and
// from the clock.
export const draftClinicalNoteSchema = z.object({
  description: requiredText('Contá qué se hizo'),
  toothCode: z
    .int(INVALID_TOOTH)
    .refine((code) => teeth.some((tooth) => tooth.code === code), INVALID_TOOTH)
    .nullish()
    .transform((code) => code ?? null),
  instructions: optionalText,
  // The procedure of a treatment plan that is done with this.
  treatmentPlanItemId: optionalId,
})

export const clinicalNoteCorrectionSchema = draftClinicalNoteSchema.extend({
  correctionReason: requiredText('Contá por qué lo corregís'),
})

const clinicalNoteVersionSchema = z.object({
  id: idSchema,
  description: z.string(),
  toothCode: z.number().nullable(),
  instructions: z.string().nullable(),
  recordedAt: momentSchema('Fecha inválida'),
  practitioner: practitionerSchema.pick({
    id: true,
    firstName: true,
    lastName: true,
  }),
  treatmentPlanItem: z
    .object({
      id: idSchema,
      treatmentPlanId: idSchema,
      procedure: procedureSchema.pick({ id: true, name: true }),
    })
    .nullable(),
  correctionReason: z.string().nullable(),
})

// Notes are never changed: a correction is another note. This is the current
// one, with the ones that it replaces, from the newest to the original.
export const clinicalNoteSchema = clinicalNoteVersionSchema.extend({
  previous: z.array(clinicalNoteVersionSchema),
})

export type ClinicalNoteVersion = z.infer<typeof clinicalNoteVersionSchema>
export type ClinicalNote = z.infer<typeof clinicalNoteSchema>
export type DraftClinicalNote = z.infer<typeof draftClinicalNoteSchema>
export type ClinicalNoteCorrection = z.infer<
  typeof clinicalNoteCorrectionSchema
>

// When the patient was attended, whenever it was corrected.
export const attendedAt = ({ recordedAt, previous }: ClinicalNote) =>
  previous.at(-1)?.recordedAt ?? recordedAt
