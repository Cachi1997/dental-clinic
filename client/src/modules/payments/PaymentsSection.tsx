import { useRef, useState } from 'react'
import {
  hasDebt,
  planBalance,
  type Payment,
  type TreatmentPlan,
} from '@dental-clinic/shared'
import { formatDate } from '../../lib/format-date'
import { formatPrice } from '../../lib/price'
import { PaymentForm } from './PaymentForm'
import { methodLabels } from './payments.format'
import { useVoidPayment } from './payments.queries'

const action =
  'cursor-pointer rounded-sm py-1 text-sm font-medium text-brand hover:underline disabled:cursor-default disabled:opacity-60'

// What was paid of a plan and what is left. The voided payments of a plan that
// went back to pending are still shown.
export function PaymentsSection({ plan }: { plan: TreatmentPlan }) {
  const { paid, due } = planBalance(plan)
  const balanceRef = useRef<HTMLParagraphElement>(null)
  // What had the focus disappears after saving, so it goes to the new balance.
  const focusBalance = () => balanceRef.current?.focus()

  if (!hasDebt(plan) && plan.payments.length === 0) return null

  return (
    <section aria-labelledby="payments" className="space-y-4 print:hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="payments" className="text-lg font-semibold">
          Pagos
        </h2>
        {hasDebt(plan) && (
          <p ref={balanceRef} role="status" tabIndex={-1}>
            <span className="text-muted">Pagó {formatPrice(paid)}. </span>
            <strong className="font-semibold">
              {due > 0 ? `Falta pagar ${formatPrice(due)}` : 'No debe nada'}
            </strong>
          </p>
        )}
      </div>
      {plan.payments.length > 0 ? (
        <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {plan.payments.map((payment) => (
            <PaymentItem
              key={payment.id}
              treatmentPlanId={plan.id}
              payment={payment}
              onVoided={focusBalance}
            />
          ))}
        </ul>
      ) : (
        <p className="text-muted">Todavía no hay pagos.</p>
      )}
      {hasDebt(plan) && due > 0 && (
        <PaymentForm
          treatmentPlanId={plan.id}
          due={due}
          onSaved={focusBalance}
        />
      )}
    </section>
  )
}

type PaymentItemProps = {
  treatmentPlanId: number
  payment: Payment
  onVoided: () => void
}

function PaymentItem({ treatmentPlanId, payment, onVoided }: PaymentItemProps) {
  const [isConfirming, setIsConfirming] = useState(false)
  const {
    mutate: voidPayment,
    error,
    isPending,
  } = useVoidPayment(treatmentPlanId, payment.id)
  const { amount, method, paidOn, voidedOn } = payment
  const name = `${formatPrice(amount)} del ${formatDate(paidOn)}`

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3">
      <div>
        <p className={voidedOn ? 'text-muted line-through' : 'font-medium'}>
          {formatPrice(amount)}
        </p>
        <p className="text-sm text-muted">
          {formatDate(paidOn)} · {methodLabels[method]}
          {voidedOn && ` · Anulado el ${formatDate(voidedOn)}`}
        </p>
      </div>
      {!voidedOn && (
        <div className="flex flex-wrap items-center gap-x-5">
          {isConfirming ? (
            <>
              <span className="text-sm">
                ¿Anular este pago? No se puede deshacer.
              </span>
              <button
                type="button"
                disabled={isPending}
                onClick={() => voidPayment(undefined, { onSuccess: onVoided })}
                className={action}
              >
                Sí, anular
              </button>
              <button
                type="button"
                // The button that had the focus is gone.
                autoFocus
                disabled={isPending}
                onClick={() => setIsConfirming(false)}
                className={action}
              >
                No
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsConfirming(true)}
              className={action}
            >
              Anular<span className="sr-only"> el pago de {name}</span>
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="w-full text-danger">
          {error.message}
        </p>
      )}
    </li>
  )
}
