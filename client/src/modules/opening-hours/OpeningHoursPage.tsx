import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { useOpeningHours } from './opening-hours.queries'
import { OpeningHoursForm } from './OpeningHoursForm'

export function OpeningHoursPage() {
  const { data, error, isFetching, refetch } = useOpeningHours()

  return (
    <>
      <PageHeader title="Horarios" />
      {data ? (
        <OpeningHoursForm hours={data} />
      ) : error ? (
        <QueryError
          error={error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      ) : (
        <Loading>Cargando horarios…</Loading>
      )}
    </>
  )
}
