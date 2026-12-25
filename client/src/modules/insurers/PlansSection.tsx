import { useState } from 'react'
import { Link } from 'react-router'
import { primaryButton, touchArea } from '../../components/button-styles'
import {
  EditableList,
  EditableRow,
  type Editing,
} from '../../components/EditableList'
import { Loading, QueryError } from '../../components/QueryStatus'
import { usePlans } from './insurers.queries'
import { PlanForm } from './PlanForm'

export function PlansSection({ insurerId }: { insurerId: number }) {
  const [editing, setEditing] = useState<Editing>(null)
  const { data: plans, error, isFetching, refetch } = usePlans(insurerId)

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

      {plans ? (
        <EditableList
          items={plans}
          editing={editing}
          emptyText="Todavía no tiene planes. Hace falta al menos uno para asignarla a un paciente."
          renderForm={(plan) => (
            <PlanForm
              insurerId={insurerId}
              plan={plan}
              onClose={() => setEditing(null)}
            />
          )}
          renderRow={(plan) => (
            <EditableRow
              title={plan.code}
              isInactive={!plan.isActive}
              editLabel={`Editar el plan ${plan.code}`}
              onEdit={() => setEditing(plan.id)}
            >
              {plan.description && <p>{plan.description}</p>}
              <Link
                to={`planes/${plan.id}`}
                aria-label={`Coberturas del plan ${plan.code}`}
                className={`text-brand underline ${touchArea}`}
              >
                Coberturas
              </Link>
            </EditableRow>
          )}
        />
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
