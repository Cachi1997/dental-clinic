import { useNavigate, useParams } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { InsurerForm } from './InsurerForm'
import { useInsurer, useSaveInsurer } from './insurers.queries'

export function EditInsurerPage() {
  const id = Number(useParams().insurerId)
  const navigate = useNavigate()
  const { data, error, isFetchedAfterMount, isFetching, refetch } =
    useInsurer(id)
  const { mutateAsync: updateInsurer } = useSaveInsurer(id)
  const detail = `/obras-sociales/${id}`

  return (
    <>
      <PageHeader
        title="Editar obra social"
        back={{ to: detail, label: data?.name ?? 'Volver' }}
      />
      {/* The form copies the data once, when it appears, so it waits for the
          current version instead of starting from a cached one. */}
      {data && isFetchedAfterMount ? (
        <InsurerForm
          defaultValues={data}
          cancelTo={detail}
          onSave={async (draft) => {
            await updateInsurer(draft)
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
        <Loading>Cargando obra social…</Loading>
      )}
    </>
  )
}
