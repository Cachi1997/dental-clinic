import { Link } from 'react-router'
import {
  hasDebt,
  planBalance,
  planTotals,
  type TreatmentPlan,
} from '@dental-clinic/shared'
import { Badge } from '../../components/Badge'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatDate } from '../../lib/format-date'
import { formatPrice } from '../../lib/price'
import { statusLabels, statusTones } from './treatment-plans.format'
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
      {data.map((plan) => {
        const { id, patient, createdOn, status } = plan
        return (
          <li key={id}>
            <Link
              to={`/presupuestos/${id}`}
              className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-3 -outline-offset-2 hover:bg-canvas"
            >
              <span className="min-w-0 wrap-anywhere">
                <span className="mr-2 font-medium">
                  {patientId === undefined
                    ? `${patient.lastName}, ${patient.firstName}`
                    : `Presupuesto N.º ${id}`}
                </span>
                <Badge tone={statusTones[status]}>{statusLabels[status]}</Badge>
                <span className="block text-sm text-muted">
                  {patientId === undefined && `N.º ${id} · `}
                  {formatDate(createdOn)}
                </span>
              </span>
              <Amount plan={plan} />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

// What is left to pay once the patient accepts, and the whole price before.
function Amount({ plan }: { plan: TreatmentPlan }) {
  if (plan.status === 'VOIDED') return null

  const isOwed = hasDebt(plan)
  const amount = isOwed ? planBalance(plan).due : planTotals(plan.items).patient
  if (isOwed && amount === 0) {
    return <span className="text-sm text-muted">Pagado</span>
  }

  return (
    <span>
      <span className="text-sm text-muted">
        {isOwed ? 'Falta pagar ' : 'Paga el paciente '}
      </span>
      {formatPrice(amount)}
    </span>
  )
}
