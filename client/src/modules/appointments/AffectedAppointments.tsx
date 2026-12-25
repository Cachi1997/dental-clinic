import { useState } from 'react'
import { Link } from 'react-router'
import { clinicDate, type Appointment } from '@dental-clinic/shared'
import { touchArea } from '../../components/button-styles'
import { formatPhone } from '../patients/patients.format'
import { formatDay, formatTimeRange } from './appointments.format'
import { scheduleUrl } from './schedule-url'

// More than these are shown on request, so the rest of the page stays in sight.
const VISIBLE = 5

type AffectedAppointmentsProps = {
  // For example, 'Hay 3 turnos fuera de horario.'
  title: string
  items: { appointment: Appointment; detail?: string }[]
  showsPractitioner: boolean
}

// Appointments that need a decision: to call the patient and move them, to
// cancel them or to leave them as they are.
export function AffectedAppointments({
  title,
  items,
  showsPractitioner,
}: AffectedAppointmentsProps) {
  const [showsAll, setShowsAll] = useState(false)
  const visible = showsAll ? items : items.slice(0, VISIBLE)

  return (
    <>
      {/* The element is always there, so screen readers announce the text when
          it appears. */}
      <p
        role="status"
        className={
          items.length > 0
            ? 'rounded-t-lg bg-warning-soft px-4 py-3 font-medium text-warning'
            : ''
        }
      >
        {items.length > 0 && title}
      </p>
      {items.length > 0 && (
        <div className="rounded-b-lg border border-t-0 border-line bg-surface">
          <ul className="divide-y divide-line">
            {visible.map(({ appointment, detail }) => {
              const { id, startsAt, patient, practitioner } = appointment
              const date = clinicDate(startsAt)
              return (
                <li key={id} className="px-4 py-3">
                  <Link
                    to={scheduleUrl(date, { appointmentId: id })}
                    className={`inline-block font-medium text-brand underline first-letter:uppercase ${touchArea}`}
                  >
                    {formatDay(date)}, {formatTimeRange(appointment)}
                  </Link>
                  <p className="wrap-anywhere pointer-coarse:mt-4">
                    {patient.lastName}, {patient.firstName} ·{' '}
                    <a
                      href={`tel:${patient.phone}`}
                      className={`text-brand underline ${touchArea}`}
                    >
                      {formatPhone(patient.phone)}
                    </a>
                    {showsPractitioner && ` · con ${practitioner.lastName}`}
                  </p>
                  {detail && <p className="text-sm text-muted">{detail}</p>}
                </li>
              )
            })}
          </ul>
          {visible.length < items.length && (
            <button
              type="button"
              onClick={() => setShowsAll(true)}
              className="w-full cursor-pointer border-t border-line px-4 py-3 text-left text-sm font-medium text-brand hover:underline"
            >
              Ver los {items.length} turnos
            </button>
          )}
        </div>
      )}
    </>
  )
}
