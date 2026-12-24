import { z } from 'zod'
import { APPOINTMENT_STEP_MINUTES } from './appointments'
import {
  dateSchema,
  idSchema,
  optionalDate,
  optionalId,
  requiredText,
} from './common'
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

// A week of opening hours with a name, such as "Verano". The default one is
// used every week, except from startsOn to endsOn of another profile. One that
// has no dates and is not the default is only stored.
//
// The profiles without a practitioner are the ones of the clinic. A practitioner
// can have others, with their own default and dates.
export const openingProfileSchema = z.object({
  id: idSchema,
  practitionerId: idSchema.nullable(),
  name: z.string(),
  isDefault: z.boolean(),
  startsOn: dateSchema.nullable(),
  endsOn: dateSchema.nullable(),
  // The seven days, from Monday to Sunday.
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

// Being the default is not here: changing it is a separate action.
export const draftOpeningProfileSchema = z
  .object({
    name: requiredText('El nombre es obligatorio'),
    startsOn: optionalDate,
    endsOn: optionalDate,
    days: z
      .array(draftDaySchema, 'Indicá los horarios de la semana')
      .refine(
        (days) =>
          days.length === weekdays.length &&
          weekdays.every((weekday, index) => days[index].weekday === weekday),
        'Tienen que estar los siete días, de lunes a domingo',
      ),
  })
  .refine(({ startsOn, endsOn }) => startsOn || !endsOn, {
    message: 'Indicá también desde qué día',
    path: ['startsOn'],
  })
  .refine(({ startsOn, endsOn }) => endsOn || !startsOn, {
    message: 'Indicá también hasta qué día',
    path: ['endsOn'],
  })
  .refine(
    ({ startsOn, endsOn }) => !startsOn || !endsOn || endsOn >= startsOn,
    {
      message: 'No puede terminar antes de empezar',
      path: ['endsOn'],
    },
  )

// A profile stays with its owner, so the owner is only given when creating it.
export const newOpeningProfileSchema = draftOpeningProfileSchema.safeExtend({
  practitionerId: optionalId,
})

export const defaultOpeningProfileSchema = z.object({
  isDefault: z.boolean('Indicá si es el perfil por defecto'),
})

// The profile that the clinic, or a practitioner, uses on a 'YYYY-MM-DD' day.
// A practitioner can have none: then the hours are the ones of the clinic.
export const openingProfileOn = (
  profiles: OpeningProfile[],
  date: string,
  practitionerId: number | null = null,
) => {
  const own = profiles.filter((item) => item.practitionerId === practitionerId)
  return (
    own.find(
      ({ startsOn, endsOn }) =>
        startsOn && endsOn && startsOn <= date && date <= endsOn,
    ) ?? own.find(({ isDefault }) => isDefault)
  )
}

export type OpeningRange = z.infer<typeof openingRangeSchema>
export type OpeningDay = z.infer<typeof openingDaySchema>
export type OpeningProfile = z.infer<typeof openingProfileSchema>
export type DraftOpeningProfile = z.infer<typeof draftOpeningProfileSchema>
export type NewOpeningProfile = z.infer<typeof newOpeningProfileSchema>
