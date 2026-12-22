import { useNavigate, useParams } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { PatientForm } from './PatientForm'
import { usePatient, useSavePatient } from './patients.queries'

export function EditPatientPage() {
  const id = Number(useParams().patientId)
  const navigate = useNavigate()
  const { data, error, isFetchedAfterMount, isFetching, refetch } =
    usePatient(id)
  const { mutateAsync: updatePatient } = useSavePatient(id)
  const detail = `/pacientes/${id}`

  return (
    <>
      <PageHeader
        title="Editar paciente"
        back={{
          to: detail,
          label: data ? `${data.lastName}, ${data.firstName}` : 'Volver',
        }}
      />
      {/* The form copies the data once, when it appears, so it waits for the
          current version instead of starting from a cached one. */}
      {data && isFetchedAfterMount ? (
        <PatientForm
          patient={data}
          cancelTo={detail}
          onSave={async (draft) => {
            await updatePatient(draft)
            await navigate(detail, { replace: true })
          }}
        />
      ) : error ? (
        <QueryError
          error={error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      ) : (
        <Loading>Cargando paciente…</Loading>
      )}
    </>
  )
}
