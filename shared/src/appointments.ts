import { z } from 'zod'
import { chairSchema } from './chairs'
import { idSchema, momentSchema } from './common'
import { APPOINTMENT_STEP_MINUTES } from './minutes'
import { patientSchema } from './patients'
import { practitionerSchema } from './practitioners'
import { procedureSchema } from './procedures'

export const appointmentStatuses = [
  'SCHEDULED',
  'ATTENDED',
  'CANCELLED_BY_PATIENT',
  'CANCELLED_BY_OFFICE',
  'NO_SHOW',
] as const

export type AppointmentStatus = (typeof appointmentStatuses)[number]

const STEP_IN_MS = APPOINTMENT_STEP_MINUTES * 60_000

export const MAX_PROCEDURE_QUANTITY = 10
const INVALID_QUANTITY = `La cantidad tiene que ser entre 1 y ${MAX_PROCEDURE_QUANTITY}`

// What is going to be done in the appointment. It can be empty: sometimes it is
// not known yet.
const draftProceduresSchema = z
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

// The status is not here: a new appointment is always scheduled, and changing
// the status is a separate action.
export const draftAppointmentSchema = z
  .object({
    patientId: z.int('Elegí un paciente').positive('Elegí un paciente'),
    practitionerId: z
      .int('Elegí un profesional')
      .positive('Elegí un profesional'),
    chairId: z.int('Elegí un sillón').positive('Elegí un sillón'),
    startsAt: momentSchema('Indicá cuándo empieza el turno'),
    endsAt: momentSchema('Indicá cuándo termina el turno'),
    procedures: draftProceduresSchema,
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
  procedures: z.array(
    z.object({
      procedure: procedureSchema.pick({ id: true, name: true }),
      quantity: z.int(),
    }),
  ),
})

export type Appointment = z.infer<typeof appointmentSchema>
export type DraftAppointment = z.infer<typeof draftAppointmentSchema>
