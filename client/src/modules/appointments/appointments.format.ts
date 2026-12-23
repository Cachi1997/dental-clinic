import {
  clinicTime,
  type Appointment,
  type AppointmentStatus,
} from '@dental-clinic/shared'

export const statusLabels: Record<AppointmentStatus, string> = {
  SCHEDULED: 'Programado',
  ATTENDED: 'Asistió',
  CANCELLED_BY_PATIENT: 'Cancelado por el paciente',
  CANCELLED_BY_OFFICE: 'Cancelado por el consultorio',
  NO_SHOW: 'Ausente',
}

export const isCancelled = ({ status }: Pick<Appointment, 'status'>) =>
  status === 'CANCELLED_BY_PATIENT' || status === 'CANCELLED_BY_OFFICE'

export const formatTimeRange = ({
  startsAt,
  endsAt,
}: Pick<Appointment, 'startsAt' | 'endsAt'>) =>
  `${clinicTime(startsAt)} a ${clinicTime(endsAt)}`

const dayFormat = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'full',
  timeZone: 'UTC',
})

// '2026-12-22' as "martes, 22 de diciembre de 2026". The text is read as
// midnight UTC, so it is also written in UTC.
export const formatDay = (date: string) => dayFormat.format(new Date(date))

// 45 as '45 minutos', 60 as '1 hora' and 75 as '1 h 15 min'.
export const formatDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} minutos`
  if (rest === 0) return hours === 1 ? '1 hora' : `${hours} horas`
  return `${hours} h ${rest} min`
}
