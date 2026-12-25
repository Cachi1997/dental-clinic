import { Link } from 'react-router'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { useSearchText } from '../../lib/use-search-text'
import { PatientList } from './PatientList'
import { usePatients } from './patients.queries'

const countLabel = (count: number) =>
  count === 1 ? '1 paciente' : `${count} pacientes`

export function PatientsPage() {
  const { text, setText, search } = useSearchText()

  return (
    <>
      <PageHeader
        title="Pacientes"
        actions={
          <div className="flex flex-wrap gap-3">
            <Link to="/pacientes/nuevo" className={primaryButton}>
              Nuevo paciente
            </Link>
            <Link to="/pacientes/ausencias" className={secondaryButton}>
              Quiénes faltan seguido
            </Link>
          </div>
        }
      />

      <label htmlFor="patient-search" className="mb-1 block font-medium">
        Buscar por nombre o documento
      </label>
      <input
        id="patient-search"
        type="search"
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="mb-6 w-full max-w-md rounded-md border border-muted bg-surface px-3 py-2"
      />

      <PatientResults search={search} />
    </>
  )
}

function PatientResults({ search }: { search: string }) {
  const { data, error, isPlaceholderData, isFetching, refetch } =
    usePatients(search)

  if (data) {
    return (
      <div className={isPlaceholderData ? 'opacity-60' : undefined}>
        <p role="status" className="mb-2 text-sm text-muted">
          {data.length > 0
            ? countLabel(data.length)
            : search
              ? 'Ningún paciente coincide con la búsqueda.'
              : 'Todavía no hay pacientes cargados.'}
        </p>
        {data.length > 0 && <PatientList patients={data} />}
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
    <Loading>Cargando pacientes…</Loading>
  )
}
