import { z } from 'zod'
import { chairSchema } from './chairs'
import { dateSchema, idSchema, optionalDate } from './common'
import { patientSchema } from './patients'
import { practitionerSchema } from './practitioners'

export const appointmentStatuses = [
  'SCHEDULED',
  'ATTENDED',
  'CANCELLED_BY_PATIENT',
  'CANCELLED_BY_OFFICE',
  'NO_SHOW',
] as const

export type AppointmentStatus = (typeof appointmentStatuses)[number]

// A moment with its time zone: '2026-12-22T10:00:00-03:00'. It always ends up
// in UTC, so two moments can be compared as text.
const moment = (message: string) =>
  z.iso
    .datetime({ offset: true, error: message })
    .transform((value) => new Date(value).toISOString())

// The schedule is divided into steps of 15 minutes. Appointments start on one of
// them and take one or more.
export const APPOINTMENT_STEP_MINUTES = 15
const STEP_IN_MS = APPOINTMENT_STEP_MINUTES * 60_000

// The status is not here: a new appointment is always scheduled, and changing
// the status is a separate action.
export const draftAppointmentSchema = z
  .object({
    patientId: z.int('Elegí un paciente').positive('Elegí un paciente'),
    practitionerId: z
      .int('Elegí un profesional')
      .positive('Elegí un profesional'),
    chairId: z.int('Elegí un sillón').positive('Elegí un sillón'),
    startsAt: moment('Indicá cuándo empieza el turno'),
    endsAt: moment('Indicá cuándo termina el turno'),
  })
  .refine(({ startsAt, endsAt }) => endsAt > startsAt, {
    message: 'El turno tiene que terminar después de empezar',
    path: ['endsAt'],
  })
  .refine(({ startsAt }) => Date.parse(startsAt) % STEP_IN_MS === 0, {
    message:
      'El turno tiene que empezar en punto, y cuarto, y media o menos cuarto',
    path: ['startsAt'],
  })
  .refine(
    ({ startsAt, endsAt }) =>
      (Date.parse(endsAt) - Date.parse(startsAt)) % STEP_IN_MS === 0,
    {
      message: 'La duración tiene que ser de 15 minutos o un múltiplo de 15',
      path: ['endsAt'],
    },
  )

export const appointmentStatusSchema = z.object({
  status: z.enum(appointmentStatuses, 'Elegí un estado válido'),
})

// Both days are included, so a single day has the same from and to. Without a
// final day, the range has no end.
export const appointmentRangeSchema = z
  .object({ from: dateSchema, to: optionalDate })
  .refine(({ from, to }) => !to || to >= from, {
    message: 'La fecha final no puede ser anterior a la inicial',
    path: ['to'],
  })

// The response brings what the schedule shows about each person and chair.
export const appointmentSchema = z.object({
  id: idSchema,
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  status: z.enum(appointmentStatuses),
  patient: patientSchema.pick({
    id: true,
    firstName: true,
    lastName: true,
    phone: true,
  }),
  practitioner: practitionerSchema.pick({
    id: true,
    firstName: true,
    lastName: true,
  }),
  chair: chairSchema.pick({ id: true, number: true }),
})

export type Appointment = z.infer<typeof appointmentSchema>
export type DraftAppointment = z.infer<typeof draftAppointmentSchema>
export type AppointmentRange = z.infer<typeof appointmentRangeSchema>
