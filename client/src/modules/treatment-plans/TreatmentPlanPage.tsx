import { useRef, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import type { TreatmentPlan, TreatmentPlanAnswer } from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatDate } from '../../lib/format-date'
import { PlanItemsTable } from './PlanItemsTable'
import { statusLabels } from './treatment-plans.format'
import {
  useAnswerTreatmentPlan,
  useTreatmentPlan,
} from './treatment-plans.queries'

export function TreatmentPlanPage() {
  const id = Number(useParams().treatmentPlanId)
  const { data: plan, error, isFetching, refetch } = useTreatmentPlan(id)

  return (
    <>
      <PageHeader
        title={plan ? `Presupuesto N.º ${plan.id}` : 'Presupuesto'}
        back={{ to: '/presupuestos', label: 'Presupuestos' }}
      />
      {plan ? (
        <Details key={plan.id} plan={plan} />
      ) : error ? (
        <QueryError
          error={error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      ) : (
        <Loading>Cargando presupuesto…</Loading>
      )}
    </>
  )
}

function Details({ plan }: { plan: TreatmentPlan }) {
  const { patient, practitioner, items } = plan
  const statusRef = useRef<HTMLElement>(null)
  const answeredOn = plan.completedOn ?? plan.approvedOn ?? plan.rejectedOn

  return (
    <div className="space-y-6">
      <dl className="grid gap-x-8 gap-y-5 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2">
        <Detail label="Paciente">
          <Link
            to={`/pacientes/${patient.id}`}
            className="text-brand hover:underline"
          >
            {patient.lastName}, {patient.firstName}
          </Link>
        </Detail>
        <Detail label="Profesional">
          {practitioner.lastName}, {practitioner.firstName}
        </Detail>
        <Detail label="Fecha">{formatDate(plan.createdOn)}</Detail>
        <Detail label="Estado">
          <span ref={statusRef} role="status" tabIndex={-1}>
            {statusLabels[plan.status]}
            {answeredOn && ` el ${formatDate(answeredOn)}`}
          </span>
        </Detail>
      </dl>
      <div>
        <PlanItemsTable
          lines={items.map((item) => ({
            ...item,
            key: item.id,
            name: item.procedure.name,
          }))}
        />
        <p className="mt-2 text-sm text-muted">
          Los precios y la cobertura son los del {formatDate(plan.createdOn)}.
          No cambian aunque cambie el catálogo.
        </p>
      </div>
      {plan.status !== 'COMPLETED' && (
        <Answer
          plan={plan}
          // The button disappears, so the focus needs another place.
          onAnswer={() => statusRef.current?.focus()}
        />
      )}
    </div>
  )
}

function Answer({
  plan,
  onAnswer,
}: {
  plan: TreatmentPlan
  onAnswer: () => void
}) {
  const { mutate, error, isPending } = useAnswerTreatmentPlan(plan.id)

  const button = (
    status: TreatmentPlanAnswer,
    label: string,
    style = secondaryButton,
  ) => (
    <button
      type="button"
      disabled={isPending}
      onClick={() => mutate(status, { onSuccess: onAnswer })}
      className={style}
    >
      {label}
    </button>
  )

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {plan.status === 'PENDING' ? (
          <>
            {button('APPROVED', 'El paciente lo aprobó', primaryButton)}
            {button('REJECTED', 'El paciente lo rechazó')}
          </>
        ) : (
          button('PENDING', 'Volver a pendiente')
        )}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-danger">
          {error.message}
        </p>
      )}
    </div>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  )
}
