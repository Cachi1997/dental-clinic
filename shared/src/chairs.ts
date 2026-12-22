import { z } from 'zod'
import { idSchema, optionalText } from './common'

const INVALID_NUMBER = 'El número de sillón tiene que ser entre 1 y 99'

export const chairSchema = z.object({
  id: idSchema,
  number: z
    .number('El número de sillón es obligatorio')
    .int(INVALID_NUMBER)
    .min(1, INVALID_NUMBER)
    .max(99, INVALID_NUMBER),
  location: optionalText,
  description: optionalText,
})

export const draftChairSchema = chairSchema.omit({ id: true })

export type Chair = z.infer<typeof chairSchema>
export type DraftChair = z.infer<typeof draftChairSchema>
