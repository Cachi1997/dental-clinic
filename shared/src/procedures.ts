import { z } from 'zod'
import { idSchema, optionalText, requiredText } from './common'
import { APPOINTMENT_STEP_MINUTES } from './minutes'

const INVALID_PRICE = 'Ingresá un precio válido, por ejemplo 25.000'
const INVALID_DURATION = 'Elegí la duración'

// In pesos, with two decimals at most.
export const moneySchema = (message: string) =>
  z.number(message).max(999_999_999, message).multipleOf(0.01, message)

export const priceSchema = moneySchema(INVALID_PRICE)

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

export const MAX_PROCEDURE_QUANTITY = 10
const INVALID_QUANTITY = `La cantidad tiene que ser entre 1 y ${MAX_PROCEDURE_QUANTITY}`

// The procedures of an appointment or of a treatment plan, as they are chosen.
export const procedureQuantitiesSchema = z
  .array(
    z.object({
      procedureId: z.int('Elegí la prestación').positive('Elegí la prestación'),
      quantity: z
        .int(INVALID_QUANTITY)
        .min(1, INVALID_QUANTITY)
        .max(MAX_PROCEDURE_QUANTITY, INVALID_QUANTITY),
    }),
    'Indicá las prestaciones',
  )
  .refine(
    (items) =>
      new Set(items.map(({ procedureId }) => procedureId)).size ===
      items.length,
    'Hay una prestación repetida. Cambiá su cantidad',
  )

export type ProcedureQuantity = z.infer<
  typeof procedureQuantitiesSchema
>[number]
