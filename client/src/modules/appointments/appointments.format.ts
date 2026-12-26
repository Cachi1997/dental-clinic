import {
  APPOINTMENT_STEP_MINUTES,
  clinicDate,
  clinicTime,
  type Appointment,
  type AppointmentStatus,
} from '@dental-clinic/shared'
import type { BadgeTone } from '../../components/Badge'

export const statusLabels: Record<AppointmentStatus, string> = {
  SCHEDULED: 'Programado',
  ATTENDED: 'Asistió',
  CANCELLED_BY_PATIENT: 'Cancelado por el paciente',
  CANCELLED_BY_OFFICE: 'Cancelado por el consultorio',
  NO_SHOW: 'Ausente',
}

export const statusTones: Record<AppointmentStatus, BadgeTone> = {
  SCHEDULED: 'info',
  ATTENDED: 'success',
  CANCELLED_BY_PATIENT: 'neutral',
  CANCELLED_BY_OFFICE: 'neutral',
  NO_SHOW: 'danger',
}

export const isCancelled = ({ status }: Pick<Appointment, 'status'>) =>
  status === 'CANCELLED_BY_PATIENT' || status === 'CANCELLED_BY_OFFICE'

export const formatTimeRange = ({
  startsAt,
  endsAt,
}: Pick<Appointment, 'startsAt' | 'endsAt'>) =>
  `${clinicTime(startsAt)} a ${clinicTime(endsAt)}`

// In minutes.
export const getDuration = ({
  startsAt,
  endsAt,
}: Pick<Appointment, 'startsAt' | 'endsAt'>) =>
  (Date.parse(endsAt) - Date.parse(startsAt)) / 60_000

// The statuses that an appointment can get next. The scheduled one undoes a
// mistake, and nobody can attend or miss a day that has not arrived.
export const nextStatuses = (
  { status, startsAt }: Pick<Appointment, 'status' | 'startsAt'>,
  today: string,
): AppointmentStatus[] => {
  if (status !== 'SCHEDULED') return ['SCHEDULED']
  return [
    ...(clinicDate(startsAt) <= today
      ? (['ATTENDED', 'NO_SHOW'] as const)
      : []),
    'CANCELLED_BY_PATIENT',
    'CANCELLED_BY_OFFICE',
  ]
}

const dayFormat = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'full',
  timeZone: 'UTC',
})

// '2026-12-22' as "martes, 22 de diciembre de 2026". The text is read as
// midnight UTC, so it is also written in UTC.
export const formatDay = (date: string) => dayFormat.format(new Date(date))

const daysFormat = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'long',
  timeZone: 'UTC',
})

// '28 de diciembre de 2026 – 3 de enero de 2027'
export const formatDays = (from: string, to: string) =>
  daysFormat.formatRange(new Date(from), new Date(to))

const weekdayFormat = new Intl.DateTimeFormat('es-AR', {
  weekday: 'short',
  timeZone: 'UTC',
})

// '2026-12-22' as 'mar 22'.
export const formatShortDay = (date: string) =>
  `${weekdayFormat.format(new Date(date))} ${Number(date.slice(-2))}`

// 45 as '45 minutos', 60 as '1 hora' and 75 as '1 h 15 min'.
export const formatDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} minutos`
  if (rest === 0) return hours === 1 ? '1 hora' : `${hours} horas`
  return `${hours} h ${rest} min`
}

// From 15 minutes to 4 hours.
const durations = Array.from(
  { length: 16 },
  (_, index) => (index + 1) * APPOINTMENT_STEP_MINUTES,
)

// The options of a duration, with the ones in use even if they are longer.
export const durationsWith = (...inUse: (number | undefined)[]) =>
  [
    ...new Set([
      ...durations,
      ...inUse.filter((minutes) => minutes !== undefined),
    ]),
  ].sort((a, b) => a - b)
