import { z } from 'zod'

const INVALID_ID = 'Elegí un valor válido'

export const idSchema = z
  .number(INVALID_ID)
  .int(INVALID_ID)
  .positive(INVALID_ID)

// Required text uses the same message when the value is missing and when it is
// empty, so the user never sees Zod's default English messages.
export const requiredText = (message: string) =>
  z.string(message).trim().min(1, message)

// Optional fields accept '', null or a missing key, and always end up as null.
// Forms send '' for empty inputs, and the database stores those as null.
export const optionalText = z
  .string()
  .trim()
  .nullish()
  .transform((value) => value || null)

// Dates without time travel as 'YYYY-MM-DD', because JSON has no date type.
export const dateSchema = z.iso.date(
  'La fecha debe tener el formato AAAA-MM-DD',
)

export const optionalDate = dateSchema
  .nullish()
  .transform((value) => value ?? null)

// A moment with its time zone: '2026-12-22T10:00:00-03:00'. It always ends up
// in UTC, so two moments can be compared as text.
export const momentSchema = (message: string) =>
  z.iso
    .datetime({ offset: true, error: message })
    .transform((value) => new Date(value).toISOString())

// Both days are included, so a single day has the same from and to. Without a
// final day, the range has no end.
export const dayRangeSchema = z
  .object({ from: dateSchema, to: optionalDate })
  .refine(({ from, to }) => !to || to >= from, {
    message: 'La fecha final no puede ser anterior a la inicial',
    path: ['to'],
  })

export type DayRange = z.infer<typeof dayRangeSchema>

export const optionalId = idSchema.nullish().transform((value) => value ?? null)

export const documentTypes = ['DNI', 'PASSPORT', 'LIBRETA'] as const

export type DocumentType = (typeof documentTypes)[number]
