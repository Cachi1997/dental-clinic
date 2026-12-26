import { useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import {
  planBalance,
  type TreatmentPlan,
  type TreatmentPlanAnswer,
} from '@dental-clinic/shared'
import { Badge } from '../../components/Badge'
import {
  primaryButton,
  secondaryButton,
  touchArea,
} from '../../components/button-styles'
import { Letterhead } from '../../components/Letterhead'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatDate } from '../../lib/format-date'
import { AuditLink } from '../audit-logs/AuditLink'
import { PaymentsSection } from '../payments/PaymentsSection'
import { PlanItemsTable } from './PlanItemsTable'
import { statusLabels, statusTones, toPlanLine } from './treatment-plans.format'
import {
  useAnswerTreatmentPlan,
  useTreatmentPlan,
  useVoidTreatmentPlan,
} from './treatment-plans.queries'

export function TreatmentPlanPage() {
  const id = Number(useParams().treatmentPlanId)
  const { data: plan, error, isFetching, refetch } = useTreatmentPlan(id)

  return (
    <>
      <Letterhead />
      <PageHeader
        title={plan ? `Presupuesto N.º ${plan.id}` : 'Presupuesto'}
        back={{ to: '/presupuestos', label: 'Presupuestos' }}
        actions={
          plan && (
            <div className="flex flex-wrap gap-3">
              {plan.status === 'PENDING' && (
                <Link
                  to={`/presupuestos/${plan.id}/editar`}
                  className={secondaryButton}
                >
                  Corregir
                </Link>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className={secondaryButton}
              >
                Imprimir
              </button>
              <AuditLink table="treatment_plans" recordId={plan.id} />
            </div>
          )
        }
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
  const answeredOn =
    plan.voidedOn ?? plan.completedOn ?? plan.approvedOn ?? plan.rejectedOn

  // The button that had the focus disappears.
  const focusStatus = () => statusRef.current?.focus()

  return (
    <div className="space-y-6">
      <dl className="grid gap-x-8 gap-y-5 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2 print:grid-cols-3">
        <Detail label="Paciente">
          <Link
            to={`/pacientes/${patient.id}`}
            className={`text-brand hover:underline print:text-ink ${touchArea}`}
          >
            {patient.lastName}, {patient.firstName}
          </Link>
        </Detail>
        <Detail label="Profesional">
          {practitioner.lastName}, {practitioner.firstName}
          {practitioner.licenseNumber && (
            <span className="block text-sm">
              Matrícula {practitioner.licenseNumber}
            </span>
          )}
        </Detail>
        <Detail label="Fecha">{formatDate(plan.createdOn)}</Detail>
        <Detail
          label="Estado"
          // On paper it only matters that it is not valid.
          className={plan.status === 'VOIDED' ? undefined : 'print:hidden'}
        >
          <span ref={statusRef} role="status" tabIndex={-1}>
            <Badge tone={statusTones[plan.status]}>
              {statusLabels[plan.status]}
            </Badge>
            {answeredOn && ` el ${formatDate(answeredOn)}`}
          </span>
        </Detail>
      </dl>
      <div>
        <PlanItemsTable lines={items.map(toPlanLine)} />
        <p className="mt-2 text-sm text-muted print:hidden">
          Cada prestación conserva el precio y la cobertura del día en que se
          agregó. No cambian aunque cambie el catálogo.
        </p>
      </div>
      <PaymentsSection plan={plan} />
      {plan.status === 'COMPLETED' ? (
        <VoidPlan id={plan.id} onVoided={focusStatus} />
      ) : (
        plan.status !== 'VOIDED' && (
          <Answer plan={plan} onAnswer={focusStatus} />
        )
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

  // There is no way back once something was done.
  if (plan.items.some(({ performedOn }) => performedOn !== null)) return null
  if (planBalance(plan).paid > 0) {
    return (
      <p className="text-sm text-muted print:hidden">
        Para volverlo a pendiente, primero hay que anular sus pagos.
      </p>
    )
  }

  return (
    <div className="print:hidden">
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

// For a visit that was charged by mistake.
function VoidPlan({ id, onVoided }: { id: number; onVoided: () => void }) {
  const [isConfirming, setIsConfirming] = useState(false)
  const { mutate: voidPlan, error, isPending } = useVoidTreatmentPlan(id)

  return (
    <div className="print:hidden">
      {isConfirming ? (
        <div className="space-y-3">
          <p>
            ¿Anular este presupuesto y sus pagos? El paciente no va a deber nada
            por él. No se puede deshacer.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={isPending}
              onClick={() => voidPlan(undefined, { onSuccess: onVoided })}
              className={secondaryButton}
            >
              Sí, anular
            </button>
            <button
              type="button"
              // The button that had the focus is gone.
              autoFocus
              disabled={isPending}
              onClick={() => setIsConfirming(false)}
              className={secondaryButton}
            >
              No
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsConfirming(true)}
          className={secondaryButton}
        >
          Anular presupuesto
        </button>
      )}
      {error && (
        <p role="alert" className="mt-3 text-danger">
          {error.message}
        </p>
      )}
    </div>
  )
}

function Detail({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={className}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  )
}
