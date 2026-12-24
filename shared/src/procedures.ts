import { z } from 'zod'
import { idSchema, optionalText, requiredText } from './common'
import { APPOINTMENT_STEP_MINUTES } from './minutes'

const INVALID_PRICE = 'Ingresá un precio válido, por ejemplo 25.000'
const INVALID_DURATION = 'Elegí la duración'

// In pesos, with two decimals at most.
export const priceSchema = z
  .number(INVALID_PRICE)
  .max(999_999_999, INVALID_PRICE)
  .multipleOf(0.01, INVALID_PRICE)

// What the clinic does: a consultation, a cleaning, an implant...
export const procedureSchema = z.object({
  id: idSchema,
  name: requiredText('El nombre es obligatorio'),
  // It can be free.
  price: priceSchema.min(0, INVALID_PRICE),
  // It suggests how long an appointment takes, so it follows the same steps.
  durationMinutes: z
    .int(INVALID_DURATION)
    .positive(INVALID_DURATION)
    .max(24 * 60, INVALID_DURATION)
    .multipleOf(
      APPOINTMENT_STEP_MINUTES,
      'La duración tiene que ser de 15 minutos o un múltiplo de 15',
    ),
  description: optionalText,
  // One that is not done any more is not deleted: appointments keep it.
  isActive: z.boolean('Indicá si la prestación está activa'),
})

export const draftProcedureSchema = procedureSchema.omit({ id: true })

export type Procedure = z.infer<typeof procedureSchema>
export type DraftProcedure = z.infer<typeof draftProcedureSchema>
