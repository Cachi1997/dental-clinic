import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  clinicDate,
  today,
  type Appointment,
  type AppointmentStatus,
} from '@dental-clinic/shared'
import { Badge } from '../../components/Badge'
import {
  primaryButton,
  dangerButton,
  secondaryButton,
  successButton,
  touchArea,
} from '../../components/button-styles'
import { SidePanel } from '../../components/SidePanel'
import { AuditLink } from '../audit-logs/AuditLink'
import type { Tone } from '../practitioners/practitioner-tones'
import { formatPhone } from '../patients/patients.format'
import {
  formatDay,
  formatDuration,
  formatTimeRange,
  getDuration,
  isCancelled,
  nextStatuses,
  statusLabels,
  statusTones,
} from './appointments.format'
import { useUpdateAppointmentStatus } from './appointments.queries'
import { editAppointmentUrl } from './schedule-url'

const actionLabels: Record<AppointmentStatus, string> = {
  SCHEDULED: 'Volver a programado',
  ATTENDED: 'Asistió',
  NO_SHOW: 'No vino',
  CANCELLED_BY_PATIENT: 'Canceló el paciente',
  CANCELLED_BY_OFFICE: 'Canceló el consultorio',
}

const statusButtons: Partial<Record<AppointmentStatus, string>> = {
  ATTENDED: successButton,
  NO_SHOW: dangerButton,
}

type AppointmentPanelProps = {
  appointment: Appointment
  // The color of the practitioner.
  tone: Tone
  // That it is outside the opening hours, or in a blocked time.
  warnings: string[]
  // The view to go back to after editing.
  isWeek: boolean
  onClose: () => void
}

// The details of an appointment, at the side of the schedule.
export function AppointmentPanel({
  appointment,
  tone,
  warnings,
  isWeek,
  onClose,
}: AppointmentPanelProps) {
  const { id, patient, practitioner, chair, procedures, status } = appointment
  const statusRef = useRef<HTMLElement>(null)
  const {
    mutate: updateStatus,
    error,
    isPending,
  } = useUpdateAppointmentStatus(id)

  return (
    <SidePanel
      title={`${patient.lastName}, ${patient.firstName}`}
      onClose={onClose}
    >
      <dl className="space-y-3">
        <Detail label="Cuándo">
          <span className="block first-letter:uppercase">
            {formatDay(clinicDate(appointment.startsAt))}
          </span>
          {formatTimeRange(appointment)} (
          {formatDuration(getDuration(appointment))})
        </Detail>
        <Detail label="Profesional">
          <span className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`size-3 shrink-0 rounded-full ${tone.solid}`}
            />
            {practitioner.lastName}, {practitioner.firstName}
          </span>
        </Detail>
        <Detail label="Sillón">{chair.number}</Detail>
        {procedures.length > 0 && (
          <Detail label="Prestaciones">
            <ul className="wrap-anywhere">
              {procedures.map(({ procedure, quantity }) => (
                <li key={procedure.id}>
                  {procedure.name}
                  {quantity > 1 && ` × ${quantity}`}
                </li>
              ))}
            </ul>
          </Detail>
        )}
        <Detail label="Teléfono">
          <a
            href={`tel:${patient.phone}`}
            className={`text-brand underline ${touchArea}`}
          >
            {formatPhone(patient.phone)}
          </a>
        </Detail>
        <Detail label="Estado">
          <span ref={statusRef} role="status" tabIndex={-1}>
            <Badge tone={statusTones[status]}>{statusLabels[status]}</Badge>
          </span>
        </Detail>
      </dl>

      {warnings.map((warning) => (
        <p
          key={warning}
          className="rounded-md bg-warning-soft px-4 py-3 text-warning wrap-anywhere"
        >
          {warning}
        </p>
      ))}

      <div className="flex flex-wrap gap-3">
        {!isCancelled(appointment) && (
          <Link to={editAppointmentUrl(id, isWeek)} className={primaryButton}>
            Mover o editar
          </Link>
        )}
        <AuditLink table="appointments" recordId={id} />
        <Link to={`/pacientes/${patient.id}`} className={secondaryButton}>
          Ver paciente
        </Link>
      </div>

      <section
        aria-labelledby="appointment-status"
        className="border-t border-line pt-5"
      >
        <h3 id="appointment-status" className="mb-3 font-medium">
          Cambiar el estado
        </h3>
        <div className="flex flex-wrap gap-3">
          {nextStatuses(appointment, today()).map((next) => (
            <button
              key={next}
              type="button"
              disabled={isPending}
              onClick={() =>
                updateStatus(next, {
                  // This button disappears, so the focus needs another place.
                  onSuccess: () => statusRef.current?.focus(),
                })
              }
              className={statusButtons[next] ?? secondaryButton}
            >
              {actionLabels[next]}
            </button>
          ))}
        </div>
        {error && (
          <p role="alert" className="mt-3 text-danger">
            {error.message}
          </p>
        )}
      </section>
    </SidePanel>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}
