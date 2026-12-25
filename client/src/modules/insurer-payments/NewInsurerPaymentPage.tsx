import { useNavigate, useParams } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { useInsurer } from '../insurers/insurers.queries'
import {
  useCreateInsurerPayment,
  useInsurerClaims,
} from './insurer-payments.queries'
import { InsurerPaymentForm } from './InsurerPaymentForm'

export function NewInsurerPaymentPage() {
  const id = Number(useParams().insurerId)
  const navigate = useNavigate()
  const insurer = useInsurer(id)
  const claims = useInsurerClaims(id)
  const { mutateAsync: createPayment } = useCreateInsurerPayment(id)
  const failed = [insurer, claims].find(({ error }) => error)
  const list = `/obras-sociales/${id}/pagos`

  return (
    <>
      <PageHeader
        title={
          insurer.data ? `Nuevo pago de ${insurer.data.name}` : 'Nuevo pago'
        }
        back={{ to: list, label: 'Pagos' }}
      />
      {/* The form copies the data once, when it appears, so it waits for the
          current version instead of starting from a cached one. */}
      {insurer.data && claims.data && claims.isFetchedAfterMount ? (
        <InsurerPaymentForm
          claims={claims.data}
          cancelTo={list}
          onSave={async (draft) => {
            await createPayment(draft)
            await navigate(list, { replace: true })
          }}
        />
      ) : failed?.error ? (
        <QueryError
          error={failed.error}
          isRetrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Loading>Cargando los trabajos…</Loading>
      )}
    </>
  )
}
