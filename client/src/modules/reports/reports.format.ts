import { appointmentStatuses, type MonthlyReport } from '@dental-clinic/shared'

const monthFormat = new Intl.DateTimeFormat('es-AR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

// '2026-12' as 'diciembre de 2026'.
export const formatMonth = (month: string) =>
  monthFormat.format(new Date(`${month}-01`))

// '1 turno' or '3 turnos'.
export const formatCount = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`

export const totalAppointments = (
  appointments: MonthlyReport['appointments'],
) =>
  appointmentStatuses.reduce((total, status) => total + appointments[status], 0)

const percentFormat = new Intl.NumberFormat('es-AR', {
  style: 'percent',
  maximumFractionDigits: 0,
})

// How many were missed out of the ones that the patient had to come to. Null
// when there were none.
export const formatAbsences = ({
  ATTENDED,
  NO_SHOW,
}: MonthlyReport['appointments']) =>
  ATTENDED + NO_SHOW === 0
    ? null
    : percentFormat.format(NO_SHOW / (ATTENDED + NO_SHOW))
