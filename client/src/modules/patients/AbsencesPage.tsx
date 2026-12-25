import { Link, useSearchParams } from 'react-router'
import {
  addDays,
  clinicDate,
  today,
  type PatientAbsences,
} from '@dental-clinic/shared'
import { SelectField } from '../../components/fields'
import { touchArea } from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatDate } from '../../lib/format-date'
import { formatPhone } from './patients.format'
import { useFrequentAbsences } from './patients.queries'

const PARAM = 'dias'

// By the number of days. The first one is the default.
const periods = [
  { days: 365, label: 'Último año' },
  { days: 180, label: 'Últimos 180 días' },
  { days: 90, label: 'Últimos 90 días' },
]

export function AbsencesPage() {
  const [params, setParams] = useSearchParams()
  const { days } =
    periods.find((period) => String(period.days) === params.get(PARAM)) ??
    periods[0]!

  return (
    <>
      <PageHeader
        title="Pacientes que faltan seguido"
        back={{ to: '/pacientes', label: 'Pacientes' }}
      />
      <p className="mb-4 max-w-prose text-muted">
        Los que faltaron sin avisar dos veces o más. Los turnos cancelados no
        cuentan.
      </p>
      <div className="mb-6 max-w-xs">
        <SelectField
          label="Período"
          required
          value={days}
          onChange={({ target }) =>
            setParams({ [PARAM]: target.value }, { replace: true })
          }
        >
          {periods.map((period) => (
            <option key={period.days} value={period.days}>
              {period.label}
            </option>
          ))}
        </SelectField>
      </div>
      <AbsenceResults from={addDays(today(), -days)} />
    </>
  )
}

function AbsenceResults({ from }: { from: string }) {
  const { data, error, isPlaceholderData, isFetching, refetch } =
    useFrequentAbsences(from)

  if (data) {
    return (
      <div className={isPlaceholderData ? 'opacity-60' : undefined}>
        <p role="status" className="mb-2 text-sm text-muted">
          {data.length === 0
            ? 'Ningún paciente faltó seguido en este período.'
            : data.length === 1
              ? '1 paciente'
              : `${data.length} pacientes`}
        </p>
        {data.length > 0 && (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {data.map((absences) => (
              <li key={absences.patient.id} className="p-4">
                <Absences absences={absences} />
              </li>
            ))}
          </ul>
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
    <Loading>Cargando las ausencias…</Loading>
  )
}

function Absences({ absences }: { absences: PatientAbsences }) {
  const { patient, missed, attended, lastMissedAt } = absences

  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
      <div className="min-w-0">
        <Link
          to={`/pacientes/${patient.id}`}
          className={`font-medium text-brand wrap-anywhere hover:underline ${touchArea}`}
        >
          {patient.lastName}, {patient.firstName}
        </Link>
        <p className="tabular-nums pointer-coarse:mt-4">
          <a
            href={`tel:${patient.phone}`}
            className={`text-brand hover:underline ${touchArea}`}
          >
            {formatPhone(patient.phone)}
          </a>
        </p>
      </div>
      <div className="sm:text-right">
        <p className="font-medium">
          Faltó a {missed} de {missed + attended} turnos
        </p>
        <p className="text-sm text-muted">
          La última vez, el {formatDate(clinicDate(lastMissedAt))}
        </p>
      </div>
    </div>
  )
}
