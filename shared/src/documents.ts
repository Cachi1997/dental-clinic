import { z } from 'zod'
import { documentTypes, type DocumentType } from './common'

const DOCUMENT_NUMBER_REQUIRED = 'El número de documento es obligatorio'

// Fields of a person's identity document, used by patients and practitioners.
export const documentFields = {
  documentType: z.enum(documentTypes, 'Elegí un tipo de documento válido'),
  // Dots and spaces are dropped and letters uppercased, so "30.123.456" is
  // stored as "30123456" and the passport "aab123" as "AAB123". The unique
  // index can then catch duplicates written in different ways.
  documentNumber: z
    .string(DOCUMENT_NUMBER_REQUIRED)
    .transform((value) => value.replace(/[.\s]/g, '').toUpperCase())
    .pipe(z.string().min(1, DOCUMENT_NUMBER_REQUIRED)),
}

type IdentityDocument = { documentType: DocumentType; documentNumber: string }

// The rule involves two fields, so each schema adds it with
// .refine(hasValidDocument, invalidDocument).
export const hasValidDocument = ({
  documentType,
  documentNumber,
}: IdentityDocument) => documentType !== 'DNI' || /^\d+$/.test(documentNumber)

export const invalidDocument = {
  message: 'El DNI solo puede tener números',
  path: ['documentNumber'],
}
