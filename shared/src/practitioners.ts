import { z } from 'zod'
import { idSchema, optionalText, requiredText } from './common'
import { documentFields, hasValidDocument, invalidDocument } from './documents'

const practitionerFields = z.object({
  firstName: requiredText('El nombre es obligatorio'),
  lastName: requiredText('El apellido es obligatorio'),
  ...documentFields,
  // As it is written on paper, such as 'MN 12345'.
  licenseNumber: optionalText,
  isActive: z.boolean('Indicá si el profesional está activo'),
})

export const draftPractitionerSchema = practitionerFields.refine(
  hasValidDocument,
  invalidDocument,
)

export const practitionerSchema = practitionerFields.extend({ id: idSchema })

export type Practitioner = z.infer<typeof practitionerSchema>
export type DraftPractitioner = z.infer<typeof draftPractitionerSchema>
