import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form'
import { Link } from 'react-router'
import type { z } from 'zod'
import {
  today,
  type DraftInsurerPayment,
  type InsurerClaim,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { CheckboxField, TextField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { ApiError } from '../../lib/api'
import { formatDate } from '../../lib/format-date'
import { showApiError } from '../../lib/form-errors'
import { formatPrice, parsePrice } from '../../lib/price'
import { countItems } from './insurer-payments.format'
import {
  messages,
  missingAmount,
  paymentFormSchema,
  paymentTotal,
  toRow,
  toRowField,
} from './payment-form'

type FormValues = z.input<typeof paymentFormSchema>
type Form = UseFormReturn<FormValues, unknown, DraftInsurerPayment>

type InsurerPaymentFormProps = {
  claims: InsurerClaim[]
  onSave: (draft: DraftInsurerPayment) => Promise<void>
  cancelTo: string
}

export function InsurerPaymentForm({
  claims: current,
  onSave,
  cancelTo,
}: InsurerPaymentFormProps) {
  // The rows are the ones that there were at first, also if the list changes.
  const [claims] = useState(current)
  const form = useForm<FormValues, unknown, DraftInsurerPayment>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: {
      paidOn: today(),
      reference: '',
      rows: claims.map(toRow),
    },
  })
  const { control, register, getValues, setValue, setError } = form
  const { errors, isSubmitting } = form.formState
  const rows = useWatch({ control, name: 'rows' })
  const chosen = rows.filter(({ isChosen }) => isChosen).length

  const onSubmit = form.handleSubmit(async (draft) => {
    if (draft.items.length === 0) {
      setError('root', { message: messages.noItems })
      return
    }
    try {
      await onSave(draft)
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      const fieldErrors = Object.fromEntries(
        Object.entries(error.fieldErrors).map(([field, message]) => [
          toRowField(field, getValues('rows')),
          message,
        ]),
      )
      showApiError(
        new ApiError(error.status, error.message, fieldErrors),
        setError,
      )
    }
  })

  if (claims.length === 0) {
    return <p className="text-muted">No hay trabajos para pagar.</p>
  }

  return (
    <form
      noValidate
      onSubmit={(event) => void onSubmit(event)}
      className="space-y-5"
    >
      <div className="grid max-w-xl items-start gap-4 sm:grid-cols-2">
        <TextField
          label="Fecha del pago"
          type="date"
          required
          max={today()}
          error={errors.paidOn?.message}
          {...register('paidOn')}
        />
        <TextField
          label="Número de liquidación"
          error={errors.reference?.message}
          {...register('reference')}
        />
      </div>

      <fieldset>
        <legend className="text-lg font-semibold">
          Trabajos que incluye el pago
        </legend>
        <p className="mb-3 max-w-prose text-muted">
          Marcá los que figuran en la liquidación. Si alguno vino con menos
          plata, corregí su monto. Si lo rechazaron, poné 0.
        </p>
        <button
          type="button"
          onClick={() => {
            const isChosen = chosen < rows.length
            rows.forEach((_, index) =>
              setValue(`rows.${index}.isChosen`, isChosen),
            )
          }}
          className={`mb-3 ${secondaryButton}`}
        >
          {chosen < rows.length ? 'Marcar todos' : 'Desmarcar todos'}
        </button>
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {claims.map((claim, index) => (
            <Row
              key={claim.treatmentPlanItemId}
              claim={claim}
              index={index}
              form={form}
            />
          ))}
        </ul>
      </fieldset>

      <p role="status" className="text-lg">
        Total del pago:{' '}
        <strong className="font-semibold">
          {formatPrice(paymentTotal(rows))}
        </strong>
        <span className="text-base text-muted"> · {countItems(chosen)}</span>
      </p>
      <FormActions
        error={errors.root?.message}
        isSubmitting={isSubmitting}
        cancel={
          <Link to={cancelTo} className={secondaryButton}>
            Cancelar
          </Link>
        }
      />
    </form>
  )
}

type RowProps = { claim: InsurerClaim; index: number; form: Form }

function Row({ claim, index, form }: RowProps) {
  const { control, register, formState } = form
  const { patient, procedure, performedOn, insurancePlan, covered, paid } =
    claim
  const row = useWatch({ control, name: `rows.${index}` })
  const missing = missingAmount(row)
  const name = `${procedure.name} de ${patient.firstName} ${patient.lastName} del ${formatDate(performedOn)}`

  return (
    <li className="p-4 sm:flex sm:items-start sm:justify-between sm:gap-6">
      <label className="flex min-w-0 cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          className="mt-1 size-5 shrink-0 accent-brand pointer-coarse:size-7"
          {...register(`rows.${index}.isChosen`)}
        />
        <span className="min-w-0 wrap-anywhere">
          <span className="block font-medium">
            {patient.lastName}, {patient.firstName}
          </span>
          <span className="block">{procedure.name}</span>
          <span className="block text-sm text-muted">
            {formatDate(performedOn)} · Plan {insurancePlan.code} · Cubre{' '}
            {formatPrice(covered)}
            {claim.isDisputed &&
              (paid > 0 ? ` · Ya pagó ${formatPrice(paid)}` : ' · Rechazado')}
          </span>
        </span>
      </label>
      {row.isChosen && (
        <div className="mt-3 space-y-2 pl-8 sm:mt-0 sm:w-64 sm:shrink-0 sm:pl-0">
          <TextField
            label={`Cuánto pagó por ${name}, en pesos`}
            hideLabel
            required
            inputMode="decimal"
            error={formState.errors.rows?.[index]?.amount?.message}
            {...register(`rows.${index}.amount`, { setValueAs: parsePrice })}
          />
          {missing !== null && (
            <CheckboxField
              label={`No reclamar los ${formatPrice(missing)} que faltan`}
              {...register(`rows.${index}.isFinal`)}
            />
          )}
        </div>
      )}
    </li>
  )
}
