import { useState } from 'react'
import { Link } from 'react-router'
import type { OpeningProfile } from '@dental-clinic/shared'
import { QueryError } from '../../components/QueryStatus'
import { formatDay, formatTimeRange } from '../appointments/appointments.format'
import { useUpcomingAppointments } from '../appointments/appointments.queries'
import { formatPhone } from '../patients/patients.format'
import { scheduleUrl } from '../appointments/schedule-url'
import { findOutsideHours } from './outside-hours'

// More than these are shown on request, so the profiles stay in sight.
const VISIBLE = 5

type OutsideHoursNoticeProps = {
  profiles: OpeningProfile[]
  practitionerId: number | null
}

// Changing the hours does not move the appointments that were already given.
// This lists the ones left out, so somebody can call the patients.
export function OutsideHoursNotice({
  profiles,
  practitionerId,
}: OutsideHoursNoticeProps) {
  const [showsAll, setShowsAll] = useState(false)
  const { data, error, isFetching, refetch } = useUpcomingAppointments()

  if (!data) {
    return error ? (
      <div className="mb-5">
        <p>No se pudo revisar si quedaron turnos fuera de horario.</p>
        <QueryError
          error={error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      </div>
    ) : null
  }

  const outside = findOutsideHours(profiles, data, practitionerId)
  const visible = showsAll ? outside : outside.slice(0, VISIBLE)

  return (
    <>
      {/* The element is always there, so screen readers announce the text when
          it appears. */}
      <p
        role="status"
        className={
          outside.length > 0
            ? 'rounded-t-lg bg-warning-soft px-4 py-3 font-medium text-warning'
            : ''
        }
      >
        {outside.length > 0 &&
          (outside.length === 1
            ? 'Hay 1 turno fuera de horario. Sigue en la agenda.'
            : `Hay ${outside.length} turnos fuera de horario. Siguen en la agenda.`)}
      </p>
      {outside.length > 0 && (
        <div className="mb-5 rounded-b-lg border border-t-0 border-line bg-surface">
          <ul className="divide-y divide-line">
            {visible.map(({ appointment, date, reasons }) => {
              const { id, patient, practitioner } = appointment
              return (
                <li key={id} className="px-4 py-3">
                  <Link
                    to={scheduleUrl(date, id)}
                    className="inline-block font-medium text-brand underline first-letter:uppercase"
                  >
                    {formatDay(date)}, {formatTimeRange(appointment)}
                  </Link>
                  <p className="wrap-anywhere">
                    {patient.lastName}, {patient.firstName}
                    {' · '}
                    <a
                      href={`tel:${patient.phone}`}
                      className="text-brand underline"
                    >
                      {formatPhone(patient.phone)}
                    </a>
                    {practitionerId === null &&
                      ` · con ${practitioner.lastName}`}
                  </p>
                  <p className="text-sm text-muted">{reasons.join(' ')}</p>
                </li>
              )
            })}
          </ul>
          {visible.length < outside.length && (
            <button
              type="button"
              onClick={() => setShowsAll(true)}
              className="w-full cursor-pointer border-t border-line px-4 py-3 text-left text-sm font-medium text-brand hover:underline"
            >
              Ver los {outside.length} turnos
            </button>
          )}
        </div>
      )}
    </>
  )
}
