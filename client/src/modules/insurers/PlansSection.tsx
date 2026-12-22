import { useState } from 'react'
import type { InsurancePlan } from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { Loading, QueryError } from '../../components/QueryStatus'
import { usePlans } from './insurers.queries'
import { PlanForm } from './PlanForm'

export function PlansSection({ insurerId }: { insurerId: number }) {
  // Only one form is open at a time: a new plan, or the plan with this id.
  const [editing, setEditing] = useState<'new' | number | null>(null)
  const { data: plans, error, isFetching, refetch } = usePlans(insurerId)
  const close = () => setEditing(null)

  return (
    <section aria-labelledby="plans-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="plans-title" className="text-lg font-semibold">
          Planes
        </h2>
        {plans && editing !== 'new' && (
          <button
            type="button"
            onClick={() => setEditing('new')}
            className={primaryButton}
          >
            Agregar plan
          </button>
        )}
      </div>

      {editing === 'new' && (
        <div className="mb-4 rounded-lg border border-line bg-surface p-4">
          <PlanForm insurerId={insurerId} onClose={close} />
        </div>
      )}

      {plans ? (
        plans.length > 0 ? (
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {plans.map((plan) => (
              <li key={plan.id} className="p-4">
                {editing === plan.id ? (
                  <PlanForm insurerId={insurerId} plan={plan} onClose={close} />
                ) : (
                  <PlanRow plan={plan} onEdit={() => setEditing(plan.id)} />
                )}
              </li>
            ))}
          </ul>
        ) : (
          editing !== 'new' && (
            <p className="text-muted">
              Todavía no tiene planes. Hace falta al menos uno para asignarla a
              un paciente.
            </p>
          )
        )
      ) : error ? (
        <QueryError
          error={error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      ) : (
        <Loading>Cargando planes…</Loading>
      )}
    </section>
  )
}

function PlanRow({
  plan,
  onEdit,
}: {
  plan: InsurancePlan
  onEdit: () => void
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0 wrap-anywhere">
        <p className="font-medium">
          {plan.code}
          {!plan.isActive && (
            <span className="ml-2 rounded-sm bg-canvas px-2 py-0.5 text-sm font-normal text-muted">
              Inactivo
            </span>
          )}
        </p>
        {plan.description && <p className="text-muted">{plan.description}</p>}
      </div>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Editar el plan ${plan.code}`}
        className={secondaryButton}
      >
        Editar
      </button>
    </div>
  )
}
