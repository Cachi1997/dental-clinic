import { z } from 'zod'
import { APPOINTMENT_STEP_MINUTES } from './appointments'
import { toMinutes } from './minutes'

// ISO 8601: Monday is 1 and Sunday is 7.
export const weekdays = [1, 2, 3, 4, 5, 6, 7] as const

// Enough to close once in the middle of the day.
export const MAX_RANGES_PER_DAY = 2

const overlaps = (one: OpeningRange, other: OpeningRange) =>
  one.start < other.end && other.start < one.end

export const openingRangeSchema = z.object({
  start: z.iso.time({ precision: -1 }),
  end: z.iso.time({ precision: -1 }),
})

// A day has one range for each time it opens: two with a break in the middle,
// none when it is closed.
export const openingDaySchema = z.object({
  weekday: z.literal(weekdays),
  ranges: z.array(openingRangeSchema),
})

// The seven days, from Monday to Sunday.
export const openingHoursSchema = z.object({
  days: z.array(openingDaySchema),
})

const draftTime = (message: string) =>
  z.iso
    .time({ precision: -1, error: message })
    .refine(
      (time) => toMinutes(time) % APPOINTMENT_STEP_MINUTES === 0,
      'Los minutos tienen que ser 00, 15, 30 o 45',
    )

const draftRangeSchema = z
  .object({
    start: draftTime('Indicá desde qué hora'),
    end: draftTime('Indicá hasta qué hora'),
  })
  // Two times written as 'HH:MM' can be compared as text.
  .refine(({ start, end }) => end > start, {
    message: 'Tiene que terminar después de empezar',
    path: ['end'],
  })

const draftDaySchema = openingDaySchema.extend({
  ranges: z
    .array(draftRangeSchema)
    .max(
      MAX_RANGES_PER_DAY,
      `Se pueden cargar hasta ${MAX_RANGES_PER_DAY} horarios por día`,
    )
    .superRefine((ranges, context) => {
      ranges.forEach((range, index) => {
        if (ranges.slice(0, index).some((other) => overlaps(range, other))) {
          context.addIssue({
            code: 'custom',
            message: 'Se superpone con otro horario del mismo día',
            path: [index, 'start'],
          })
        }
      })
    }),
})

// The whole week is saved at once.
export const draftOpeningHoursSchema = z.object({
  days: z
    .array(draftDaySchema, 'Indicá los horarios de la semana')
    .refine(
      (days) =>
        days.length === weekdays.length &&
        weekdays.every((weekday, index) => days[index].weekday === weekday),
      'Tienen que estar los siete días, de lunes a domingo',
    ),
})

export type OpeningRange = z.infer<typeof openingRangeSchema>
export type OpeningDay = z.infer<typeof openingDaySchema>
export type OpeningHours = z.infer<typeof openingHoursSchema>
