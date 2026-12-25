import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  clinicDate,
  today,
  type Appointment,
  type AppointmentStatus,
} from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { AuditLink } from '../audit-logs/AuditLink'
import { formatPhone } from '../patients/patients.format'
import {
  formatDay,
  formatDuration,
  formatTimeRange,
  getDuration,
  isCancelled,
  nextStatuses,
  statusLabels,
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

type AppointmentPanelProps = {
  appointment: Appointment
  // That it is outside the opening hours, or in a blocked time.
  warnings: string[]
  // The view to go back to after editing.
  isWeek: boolean
  onClose: () => void
}

// The details of an appointment, at the side of the schedule.
export function AppointmentPanel({
  appointment,
  warnings,
  isWeek,
  onClose,
}: AppointmentPanelProps) {
  const { id, patient, practitioner, chair, procedures, status } = appointment
  const dialogRef = useRef<HTMLDialogElement>(null)
  const statusRef = useRef<HTMLElement>(null)
  const {
    mutate: updateStatus,
    error,
    isPending,
  } = useUpdateAppointmentStatus(id)

  // A modal dialog keeps the focus inside, closes with Escape and gives the
  // focus back to the appointment. It has to close before React removes it.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="appointment-title"
      // The event arrives later: by then the panel can be open again, because
      // React runs effects twice in development, or gone.
      onClose={({ currentTarget }) => {
        if (currentTarget.isConnected && !currentTarget.open) onClose()
      }}
      // The content covers the dialog, so a click on it is on the backdrop.
      onClick={({ target, currentTarget }) => {
        if (target === currentTarget) currentTarget.close()
      }}
      className="ml-auto h-dvh max-h-none w-full max-w-md bg-surface text-ink shadow-xl backdrop:bg-ink/30"
    >
      <div className="min-h-full space-y-5 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="appointment-title"
            className="min-w-0 text-xl font-semibold wrap-anywhere"
          >
            {patient.lastName}, {patient.firstName}
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className={secondaryButton}
          >
            Cerrar
          </button>
        </div>

        <dl className="space-y-3">
          <Detail label="Cuándo">
            <span className="block first-letter:uppercase">
              {formatDay(clinicDate(appointment.startsAt))}
            </span>
            {formatTimeRange(appointment)} (
            {formatDuration(getDuration(appointment))})
          </Detail>
          <Detail label="Profesional">
            {practitioner.lastName}, {practitioner.firstName}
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
            <a href={`tel:${patient.phone}`} className="text-brand underline">
              {formatPhone(patient.phone)}
            </a>
          </Detail>
          <Detail label="Estado">
            <span ref={statusRef} role="status" tabIndex={-1}>
              {statusLabels[status]}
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
                className={secondaryButton}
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
      </div>
    </dialog>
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
