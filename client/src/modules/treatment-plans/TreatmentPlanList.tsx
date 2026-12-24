import { Link } from 'react-router'
import { planTotals } from '@dental-clinic/shared'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatDate } from '../../lib/format-date'
import { formatPrice } from '../../lib/price'
import { statusLabels } from './treatment-plans.format'
import { useTreatmentPlans } from './treatment-plans.queries'

type TreatmentPlanListProps = {
  // Only the ones of this patient, whose name is then left out.
  patientId?: number
  emptyText: string
}

export function TreatmentPlanList({
  patientId,
  emptyText,
}: TreatmentPlanListProps) {
  const { data, error, isFetching, refetch } = useTreatmentPlans(patientId)

  if (!data) {
    return error ? (
      <QueryError
        error={error}
        isRetrying={isFetching}
        onRetry={() => void refetch()}
      />
    ) : (
      <Loading>Cargando presupuestos…</Loading>
    )
  }

  if (data.length === 0) return <p className="text-muted">{emptyText}</p>

  return (
    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
      {data.map(({ id, patient, createdOn, status, items }) => (
        <li key={id}>
          <Link
            to={`/presupuestos/${id}`}
            className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-3 -outline-offset-2 hover:bg-canvas"
          >
            <span className="min-w-0 wrap-anywhere">
              <span className="font-medium">
                {patientId === undefined
                  ? `${patient.lastName}, ${patient.firstName}`
                  : `Presupuesto N.º ${id}`}
              </span>
              <span className="block text-sm text-muted">
                {patientId === undefined && `N.º ${id} · `}
                {formatDate(createdOn)} · {statusLabels[status]}
              </span>
            </span>
            <span>
              <span className="text-sm text-muted">Paga el paciente </span>
              {formatPrice(planTotals(items).patient)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
