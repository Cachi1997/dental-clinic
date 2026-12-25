import { useRef } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import {
  PATIENTS_PER_PAGE,
  today,
  type OverduePatient,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { SelectField } from '../../components/fields'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { clinic } from '../../lib/clinic'
import { formatDate } from '../../lib/format-date'
import { Pages } from './Pages'
import { formatCount, pageUrl, parsePage } from './patients-page'
import { formatPhone, formatTimeSince, reminderUrl } from './patients.format'
import { useOverduePatients } from './patients.queries'

const PARAM = 'meses'

// By the number of months. The first one is the default.
const periods = [
  { months: 6, label: 'Más de 6 meses' },
  { months: 12, label: 'Más de 1 año' },
  { months: 24, label: 'Más de 2 años' },
]

export function OverduePatientsPage() {
  const [params, setParams] = useSearchParams()
  const { months } =
    periods.find((period) => String(period.months) === params.get(PARAM)) ??
    periods[0]!

  return (
    <>
      <PageHeader
        title="Pacientes sin control"
        back={{ to: '/pacientes', label: 'Pacientes' }}
      />
      <p className="mb-4 max-w-prose text-muted">
        Los que vinieron alguna vez, hace mucho que no vuelven y no tienen un
        turno reservado.
      </p>
      <div className="mb-6 max-w-xs">
        <SelectField
          label="No vienen hace"
          required
          value={months}
          onChange={({ target }) =>
            setParams({ [PARAM]: target.value }, { replace: true })
          }
        >
          {periods.map((period) => (
            <option key={period.months} value={period.months}>
              {period.label}
            </option>
          ))}
        </SelectField>
      </div>
      <Results months={months} />
    </>
  )
}

function Results({ months }: { months: number }) {
  const [params] = useSearchParams()
  const statusRef = useRef<HTMLParagraphElement>(null)
  const { data, error, isPlaceholderData, isFetching, refetch } =
    useOverduePatients(months, parsePage(params))

  if (data) {
    // While another page loads, it is still the one on screen.
    const { page, total, patients } = data
    const pageCount = Math.max(1, Math.ceil(total / PATIENTS_PER_PAGE))
    // The last page can be gone after giving some appointments.
    if (page > pageCount) {
      return <Navigate to={pageUrl(params, pageCount)} replace />
    }

    return (
      <div className={isPlaceholderData ? 'opacity-60' : undefined}>
        <p
          ref={statusRef}
          tabIndex={-1}
          role="status"
          className="mb-2 text-sm text-muted"
        >
          {total > 0
            ? formatCount(data)
            : 'No hay ningún paciente para llamar.'}
        </p>
        {total > 0 && (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {patients.map((overdue) => (
              <li key={overdue.patient.id} className="p-4">
                <Overdue overdue={overdue} />
              </li>
            ))}
          </ul>
        )}
        {pageCount > 1 && (
          <Pages
            page={page}
            pageCount={pageCount}
            // To the start of the list, which is also read aloud.
            onChange={() => statusRef.current?.focus()}
          />
        )}
      </div>
    )
  }

  return error ? (
    <QueryError
      error={error}
      isRetrying={isFetching}
      onRetry={() => void refetch()}
    />
  ) : (
    <Loading>Cargando los pacientes…</Loading>
  )
}

function Overdue({ overdue }: { overdue: OverduePatient }) {
  const { patient, lastVisitOn } = overdue
  const whatsApp = reminderUrl(patient, clinic.name)

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 wrap-anywhere">
        <Link
          to={`/pacientes/${patient.id}`}
          className="font-medium text-brand hover:underline"
        >
          {patient.lastName}, {patient.firstName}
        </Link>
        <p className="tabular-nums">
          <a
            href={`tel:${patient.phone}`}
            className="text-brand hover:underline"
          >
            {formatPhone(patient.phone)}
          </a>
          {patient.guardian && (
            <span className="text-muted"> · {patient.guardian}</span>
          )}
        </p>
        <p className="text-sm text-muted">
          Vino por última vez {formatTimeSince(lastVisitOn, today())}, el{' '}
          {formatDate(lastVisitOn)}
        </p>
      </div>
      {whatsApp && (
        <a
          href={whatsApp}
          target="_blank"
          rel="noreferrer"
          className={secondaryButton}
        >
          Escribir por WhatsApp
          <span className="sr-only">
            {' '}
            a {patient.firstName} {patient.lastName}
          </span>
        </a>
      )}
    </div>
  )
}
