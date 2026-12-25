import { z } from 'zod'
import { idSchema, momentSchema, optionalText } from './common'
import { practitionerSchema } from './practitioners'
import { teeth, toothCodeSchema } from './teeth'

// What is in the place of the tooth.
export const toothConditions = [
  'NATURAL',
  'CROWN',
  'IMPLANT',
  'IMPLANT_CROWN',
  'MISSING',
] as const

// Occlusal is the one that bites, also in the front teeth.
export const toothSurfaces = [
  'buccal',
  'lingual',
  'mesial',
  'distal',
  'occlusal',
] as const

export const surfaceConditions = ['HEALTHY', 'CARIES', 'FILLED'] as const

export type ToothCondition = (typeof toothConditions)[number]
export type ToothSurface = (typeof toothSurfaces)[number]
export type SurfaceCondition = (typeof surfaceConditions)[number]

const surfaceSchema = z.enum(
  surfaceConditions,
  'Elegí un estado válido para la cara',
)

const toothFields = z.object({
  toothCode: toothCodeSchema,
  condition: z.enum(toothConditions, 'Elegí un estado válido para la pieza'),
  surfaces: z.object({
    buccal: surfaceSchema,
    lingual: surfaceSchema,
    mesial: surfaceSchema,
    distal: surfaceSchema,
    occlusal: surfaceSchema,
  }),
  notes: optionalText,
})

// Only a natural tooth has surfaces to look at.
export const draftToothRecordSchema = toothFields.refine(
  ({ condition, surfaces }) =>
    condition === 'NATURAL' ||
    toothSurfaces.every((surface) => surfaces[surface] === 'HEALTHY'),
  {
    message: 'Solo una pieza natural puede tener caras marcadas',
    path: ['surfaces'],
  },
)

// Several at once, because the first time the whole mouth is examined.
export const draftToothRecordsSchema = z.object({
  records: z
    .array(draftToothRecordSchema)
    .min(1, 'Marcá al menos una pieza')
    .max(teeth.length, 'Hay demasiadas piezas')
    .refine(
      (records) =>
        new Set(records.map(({ toothCode }) => toothCode)).size ===
        records.length,
      'Hay una pieza repetida',
    ),
})

// The whole state of a tooth at a moment. Records are never changed: the last
// one of each tooth is how it is now, and the others are its history.
export const toothRecordSchema = toothFields.extend({
  id: idSchema,
  recordedAt: momentSchema('Fecha inválida'),
  practitioner: practitionerSchema.pick({
    id: true,
    firstName: true,
    lastName: true,
  }),
})

export type ToothRecord = z.infer<typeof toothRecordSchema>
export type DraftToothRecord = z.infer<typeof draftToothRecordSchema>
export type DraftToothRecords = z.infer<typeof draftToothRecordsSchema>
