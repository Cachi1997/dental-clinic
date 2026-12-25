import type { InsurerPayment } from '@dental-clinic/shared'
import { formatDate } from '../../lib/format-date'
import { formatPrice } from '../../lib/price'
import { VoidAction } from '../payments/VoidAction'
import { countItems, sumAmounts } from './insurer-payments.format'
import { useVoidInsurerPayment } from './insurer-payments.queries'

type PaymentItemProps = {
  insurerId: number
  payment: InsurerPayment
  onVoided: () => void
}

export function PaymentItem({
  insurerId,
  payment,
  onVoided,
}: PaymentItemProps) {
  const { id, paidOn, reference, voidedOn, items } = payment
  const {
    mutate: voidPayment,
    error,
    isPending,
  } = useVoidInsurerPayment(insurerId, id)
  const total = formatPrice(sumAmounts(items.map(({ amount }) => amount)))

  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <div className="min-w-0 wrap-anywhere">
          <p className={voidedOn ? 'text-muted line-through' : 'font-medium'}>
            {total}
          </p>
          <p className="text-sm text-muted">
            {formatDate(paidOn)}
            {reference && ` · Liquidación ${reference}`}
            {voidedOn && ` · Anulado el ${formatDate(voidedOn)}`}
          </p>
        </div>
        {!voidedOn && (
          <VoidAction
            name={`${total} del ${formatDate(paidOn)}`}
            isPending={isPending}
            onConfirm={() => voidPayment(undefined, { onSuccess: onVoided })}
          />
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger">
          {error.message}
        </p>
      )}
      <details className="mt-1 text-sm">
        <summary className="w-fit cursor-pointer py-1 text-brand pointer-coarse:py-3">
          {countItems(items.length)}
        </summary>
        <ul className="mt-1 space-y-1">
          {items.map(({ treatmentPlanItemId, patient, procedure, amount }) => (
            <li
              key={treatmentPlanItemId}
              className="flex justify-between gap-x-6"
            >
              <span className="min-w-0 wrap-anywhere">
                {patient.lastName}, {patient.firstName} · {procedure.name}
              </span>
              <span className="whitespace-nowrap tabular-nums">
                {amount > 0 ? formatPrice(amount) : 'Rechazado'}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </li>
  )
}
