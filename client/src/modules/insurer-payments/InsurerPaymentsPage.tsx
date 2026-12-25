import { useRef, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import {
  toCents,
  type InsurerClaim,
  type InsurerPayment,
} from '@dental-clinic/shared'
import { primaryButton, touchArea } from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatDate } from '../../lib/format-date'
import { formatPrice } from '../../lib/price'
import { useInsurer } from '../insurers/insurers.queries'
import { Figure } from '../reports/Figure'
import { ReportTable } from '../reports/ReportTable'
import { countItems, sumAmounts } from './insurer-payments.format'
import {
  useInsurerClaims,
  useInsurerPayments,
} from './insurer-payments.queries'
import { PaymentItem } from './PaymentItem'

export function InsurerPaymentsPage() {
  const id = Number(useParams().insurerId)
  const insurer = useInsurer(id)
  const claims = useInsurerClaims(id)
  const payments = useInsurerPayments(id)
  const failed = [insurer, claims, payments].find(({ error }) => error)
  const name = insurer.data?.name

  return (
    <>
      <PageHeader
        title={name ? `Pagos de ${name}` : 'Pagos de la obra social'}
        back={{ to: `/obras-sociales/${id}`, label: name ?? 'Volver' }}
        actions={
          claims.data &&
          claims.data.length > 0 && (
            <Link to="nuevo" className={primaryButton}>
              Registrar pago
            </Link>
          )
        }
      />
      {insurer.data && claims.data && payments.data ? (
        <Content insurerId={id} claims={claims.data} payments={payments.data} />
      ) : failed?.error ? (
        <QueryError
          error={failed.error}
          isRetrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Loading>Cargando los pagos…</Loading>
      )}
    </>
  )
}

const dueOf = ({ covered, paid }: InsurerClaim) => toCents(covered - paid)

type ContentProps = {
  insurerId: number
  claims: InsurerClaim[]
  payments: InsurerPayment[]
}

function Content({ insurerId, claims, payments }: ContentProps) {
  const paymentsRef = useRef<HTMLHeadingElement>(null)
  const waiting = claims.filter(({ isDisputed }) => !isDisputed)
  const disputed = claims.filter(({ isDisputed }) => isDisputed)

  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-2">
        <Figure
          label="Falta que pague"
          value={formatPrice(sumAmounts(waiting.map(dueOf)))}
        >
          {waiting.length > 0
            ? `${countItems(waiting.length)} sin respuesta`
            : 'Respondió por todos los trabajos'}
        </Figure>
        <Figure
          label="Diferencias"
          value={formatPrice(sumAmounts(disputed.map(dueOf)))}
        >
          {disputed.length > 0
            ? `${countItems(disputed.length)} que pagó de menos o rechazó`
            : 'No pagó de menos ni rechazó ningún trabajo'}
        </Figure>
      </dl>

      <Section title="Trabajos sin respuesta">
        {waiting.length > 0 ? (
          <ReportTable
            caption="Trabajos sin respuesta"
            headers={['Trabajo', 'Tiene que pagar']}
            rows={waiting.map((claim) => ({
              key: claim.treatmentPlanItemId,
              cells: [<Work claim={claim} />, formatPrice(claim.covered)],
            }))}
          />
        ) : (
          <p className="text-muted">
            No hay ninguno. Aparecen cuando se realiza una prestación que la
            obra social cubre.
          </p>
        )}
      </Section>

      {disputed.length > 0 && (
        <Section title="Pagados de menos o rechazados">
          <p className="mb-3 max-w-prose text-muted">
            Si la obra social paga la diferencia, o si ya no la vas a reclamar,
            registralo en un pago nuevo.
          </p>
          <ReportTable
            caption="Pagados de menos o rechazados"
            headers={['Trabajo', 'Cubre', 'Pagó', 'Diferencia']}
            rows={disputed.map((claim) => ({
              key: claim.treatmentPlanItemId,
              cells: [
                <Work claim={claim} />,
                formatPrice(claim.covered),
                formatPrice(claim.paid),
                formatPrice(dueOf(claim)),
              ],
            }))}
          />
        </Section>
      )}

      <section className="mt-8">
        <h2
          ref={paymentsRef}
          tabIndex={-1}
          className="mb-3 text-lg font-semibold"
        >
          Pagos recibidos
        </h2>
        {payments.length > 0 ? (
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {payments.map((payment) => (
              <PaymentItem
                key={payment.id}
                insurerId={insurerId}
                payment={payment}
                // The button that had the focus is gone.
                onVoided={() => paymentsRef.current?.focus()}
              />
            ))}
          </ul>
        ) : (
          <p className="text-muted">Todavía no hay pagos.</p>
        )}
      </section>
    </>
  )
}

function Work({ claim }: { claim: InsurerClaim }) {
  const { patient, procedure, performedOn, insurancePlan } = claim
  return (
    <>
      <Link
        to={`/presupuestos/${claim.treatmentPlanId}`}
        className={`font-medium text-brand hover:underline ${touchArea}`}
      >
        {patient.lastName}, {patient.firstName}
      </Link>
      <p>{procedure.name}</p>
      <p className="text-sm text-muted">
        {formatDate(performedOn)} · Plan {insurancePlan.code}
      </p>
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}
