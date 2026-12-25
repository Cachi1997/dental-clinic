import { z } from 'zod'
import type { Appointment } from './appointments'
import { APPOINTMENT_STEP_MINUTES } from './minutes'
import { addDays, clinicDate, clinicTime } from './clinic-time'
import {
  idSchema,
  momentSchema,
  optionalDate,
  optionalId,
  optionalText,
} from './common'
import { practitionerSchema } from './practitioners'

const STEP_IN_MS = APPOINTMENT_STEP_MINUTES * 60_000
const WEEK_IN_MS = 7 * 24 * 60 * 60_000

type TimeRange = { startsAt: string; endsAt: string }

// A whole day goes from its midnight to the next one.
export const isAllDay = ({ startsAt, endsAt }: TimeRange) =>
  clinicTime(startsAt) === '00:00' && clinicTime(endsAt) === '00:00'

// Time when no appointments are given: holidays, a course... Without a
// practitioner it is for the whole clinic.
export const draftScheduleBlockSchema = z
  .object({
    practitionerId: optionalId,
    startsAt: momentSchema('Indicá cuándo empieza el bloqueo'),
    endsAt: momentSchema('Indicá cuándo termina el bloqueo'),
    reason: optionalText,
  })
  .refine(({ startsAt, endsAt }) => endsAt > startsAt, {
    message: 'El bloqueo tiene que terminar después de empezar',
    path: ['endsAt'],
  })
  .refine(
    ({ startsAt, endsAt }) =>
      Date.parse(startsAt) % STEP_IN_MS === 0 &&
      Date.parse(endsAt) % STEP_IN_MS === 0,
    {
      message:
        'El bloqueo tiene que empezar y terminar en punto, y cuarto, y media o menos cuarto',
      path: ['startsAt'],
    },
  )
  // From Monday at 14:00 to Wednesday at 17:00 could also mean three
  // afternoons, so it is not accepted.
  .refine(
    (block) =>
      isAllDay(block) ||
      clinicDate(block.startsAt) === clinicDate(block.endsAt),
    {
      message: 'Un bloqueo es de días completos o de unas horas del mismo día',
      path: ['endsAt'],
    },
  )

// It repeats every week, on the same day and hours, while it starts on this day
// or before. Each week is saved as another block, so a single one can be changed
// or removed.
export const newScheduleBlockSchema = draftScheduleBlockSchema
  .safeExtend({ repeatUntil: optionalDate })
  .superRefine(({ startsAt, endsAt, repeatUntil }, context) => {
    if (repeatUntil === null) return
    const report = (message: string) =>
      context.addIssue({ code: 'custom', path: ['repeatUntil'], message })
    const firstDay = clinicDate(startsAt)

    if (Date.parse(endsAt) - Date.parse(startsAt) > WEEK_IN_MS) {
      report('Un bloqueo de más de una semana no se puede repetir')
    } else if (repeatUntil < addDays(firstDay, 7)) {
      report('Tiene que ser por lo menos una semana después del bloqueo')
    } else if (repeatUntil > addDays(firstDay, 365)) {
      report('Se puede repetir por un año como máximo')
    }
  })

// When each of the blocks starts and ends. There is only one without a
// repetition.
export const repeatedTimes = ({
  startsAt,
  endsAt,
  repeatUntil,
}: TimeRange & { repeatUntil: string | null }): TimeRange[] => {
  const times = [{ startsAt, endsAt }]
  if (repeatUntil === null) return times
  // The clinic has no daylight saving time, so a week always lasts the same.
  const move = (moment: string, weeks: number) =>
    new Date(Date.parse(moment) + weeks * WEEK_IN_MS).toISOString()
  for (
    let next = move(startsAt, 1);
    clinicDate(next) <= repeatUntil;
    next = move(startsAt, times.length)
  ) {
    times.push({ startsAt: next, endsAt: move(endsAt, times.length) })
  }
  return times
}

export const scheduleBlockSchema = z.object({
  id: idSchema,
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  reason: z.string().nullable(),
  // The same for all the weeks of a block that repeats.
  seriesId: z.uuid().nullable(),
  practitioner: practitionerSchema
    .pick({ id: true, firstName: true, lastName: true })
    .nullable(),
})

export type ScheduleBlock = z.infer<typeof scheduleBlockSchema>
export type DraftScheduleBlock = z.infer<typeof draftScheduleBlockSchema>
export type NewScheduleBlock = z.infer<typeof newScheduleBlockSchema>

// Whether an appointment falls in the time of a block, even in part. One that
// starts when the block ends does not.
export const isBlockedBy = (
  { startsAt, endsAt, practitioner }: ScheduleBlock,
  appointment: Pick<Appointment, 'startsAt' | 'endsAt' | 'practitioner'>,
) =>
  (practitioner === null || practitioner.id === appointment.practitioner.id) &&
  startsAt < appointment.endsAt &&
  appointment.startsAt < endsAt
