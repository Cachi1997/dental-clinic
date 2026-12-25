import { Link, useParams } from 'react-router'
import {
  primaryButton,
  secondaryButton,
  touchArea,
} from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatAgreement } from './insurers.format'
import { useInsurer } from './insurers.queries'
import { PlansSection } from './PlansSection'

const back = { to: '/obras-sociales', label: 'Obras sociales' }

export function InsurerPage() {
  const id = Number(useParams().insurerId)
  const { data: insurer, error, isFetching, refetch } = useInsurer(id)

  if (!insurer) {
    return (
      <>
        <PageHeader title="Obra social" back={back} />
        {error ? (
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

  return (
    <>
      <PageHeader
        title={insurer.name}
        back={back}
        actions={
          <div className="flex flex-wrap gap-3">
            <Link to="pagos" className={primaryButton}>
              Pagos
            </Link>
            <Link to="editar" className={secondaryButton}>
              Editar
            </Link>
          </div>
        }
      />
      <p>{formatAgreement(insurer)}</p>
      <p className="mb-10 text-muted">
        {insurer.phone ? (
          <>
            Teléfono:{' '}
            <a
              href={`tel:${insurer.phone}`}
              className={`text-brand hover:underline ${touchArea}`}
            >
              {insurer.phone}
            </a>
          </>
        ) : (
          'Sin teléfono cargado'
        )}
      </p>
      <PlansSection key={id} insurerId={id} />
    </>
  )
}
