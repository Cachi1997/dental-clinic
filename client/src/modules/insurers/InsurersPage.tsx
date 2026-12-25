import { Link } from 'react-router'
import { primaryButton } from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatBalance } from '../insurer-payments/insurer-payments.format'
import { useInsurerBalances } from '../insurer-payments/insurer-payments.queries'
import { formatAgreement } from './insurers.format'
import { useInsurers } from './insurers.queries'

export function InsurersPage() {
  return (
    <>
      <PageHeader
        title="Obras sociales"
        actions={
          <Link to="nueva" className={primaryButton}>
            Nueva obra social
          </Link>
        }
      />
      <InsurerList />
    </>
  )
}

function InsurerList() {
  const { data, error, isFetching, refetch } = useInsurers()
  // The list is useful without what they owe, so it does not wait for it.
  const { data: balances } = useInsurerBalances()

  if (!data) {
    return error ? (
      <QueryError
        error={error}
        isRetrying={isFetching}
        onRetry={() => void refetch()}
      />
    ) : (
      <Loading>Cargando obras sociales…</Loading>
    )
  }

  if (data.length === 0) {
    return <p className="text-muted">Todavía no hay obras sociales cargadas.</p>
  }

  return (
    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
      {data.map((insurer) => {
        const balance = balances?.find((item) => item.insurerId === insurer.id)
        return (
          <li key={insurer.id}>
            <Link
              to={String(insurer.id)}
              className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-3 -outline-offset-2 hover:bg-canvas"
            >
              <span className="font-medium wrap-anywhere">{insurer.name}</span>
              <span className="text-sm text-muted">
                {formatAgreement(insurer)}
              </span>
              {balance && (
                <span className="w-full text-sm">{formatBalance(balance)}</span>
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
