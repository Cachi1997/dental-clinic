import { z } from 'zod'
import type { Appointment } from './appointments'
import { APPOINTMENT_STEP_MINUTES } from './minutes'
import { clinicDate, clinicTime } from './clinic-time'
import { idSchema, momentSchema, optionalId, optionalText } from './common'
import { practitionerSchema } from './practitioners'

const STEP_IN_MS = APPOINTMENT_STEP_MINUTES * 60_000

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

export const scheduleBlockSchema = z.object({
  id: idSchema,
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  reason: z.string().nullable(),
  practitioner: practitionerSchema
    .pick({ id: true, firstName: true, lastName: true })
    .nullable(),
})

export type ScheduleBlock = z.infer<typeof scheduleBlockSchema>
export type DraftScheduleBlock = z.infer<typeof draftScheduleBlockSchema>

// Whether an appointment falls in the time of a block, even in part. One that
// starts when the block ends does not.
export const isBlockedBy = (
  { startsAt, endsAt, practitioner }: ScheduleBlock,
  appointment: Pick<Appointment, 'startsAt' | 'endsAt' | 'practitioner'>,
) =>
  (practitioner === null || practitioner.id === appointment.practitioner.id) &&
  startsAt < appointment.endsAt &&
  appointment.startsAt < endsAt
