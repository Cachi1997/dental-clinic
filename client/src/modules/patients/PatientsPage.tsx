import { useRef } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { PATIENTS_PER_PAGE } from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { controlStyle } from '../../components/fields'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { useSearchText } from '../../lib/use-search-text'
import { PatientList } from './PatientList'
import { formatCount, pageUrl, parsePage } from './patients-page'
import { usePatients } from './patients.queries'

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
        className={`mb-6 w-full max-w-md ${controlStyle}`}
      />

      <PatientResults search={search} />
    </>
  )
}

function PatientResults({ search }: { search: string }) {
  const [params] = useSearchParams()
  const statusRef = useRef<HTMLParagraphElement>(null)
  const { data, error, isPlaceholderData, isFetching, refetch } = usePatients(
    search,
    { page: parsePage(params) },
  )

  if (data) {
    // While another page loads, it is still the one on screen.
    const { page, total } = data
    const pageCount = Math.max(1, Math.ceil(total / PATIENTS_PER_PAGE))
    // An old link can ask for a page that is not there anymore.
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
            : search
              ? 'Ningún paciente coincide con la búsqueda.'
              : 'Todavía no hay pacientes cargados.'}
        </p>
        {total > 0 && <PatientList patients={data.patients} />}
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
    <Loading>Cargando pacientes…</Loading>
  )
}

type PagesProps = { page: number; pageCount: number; onChange: () => void }

function Pages({ page, pageCount, onChange }: PagesProps) {
  const [params] = useSearchParams()

  return (
    <nav
      aria-label="Páginas"
      className="mt-4 flex flex-wrap items-center gap-4"
    >
      {page > 1 && (
        <Link
          to={pageUrl(params, page - 1)}
          onClick={onChange}
          className={secondaryButton}
        >
          Anterior
        </Link>
      )}
      <p className="tabular-nums">
        Página {page} de {pageCount}
      </p>
      {page < pageCount && (
        <Link
          to={pageUrl(params, page + 1)}
          onClick={onChange}
          className={secondaryButton}
        >
          Siguiente
        </Link>
      )}
    </nav>
  )
}
