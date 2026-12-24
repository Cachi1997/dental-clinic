import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import {
  draftPaymentSchema,
  paymentMethods,
  today,
  type DraftPayment,
} from '@dental-clinic/shared'
import { primaryButton } from '../../components/button-styles'
import { SelectField, TextField } from '../../components/fields'
import { showApiError } from '../../lib/form-errors'
import { formatPrice, parsePrice } from '../../lib/price'
import { methodLabels } from './payments.format'
import { useCreatePayment } from './payments.queries'

type PaymentFormProps = {
  treatmentPlanId: number
  // What is left to pay.
  due: number
  onSaved: () => void
}

export function PaymentForm({
  treatmentPlanId,
  due,
  onSaved,
}: PaymentFormProps) {
  const { mutateAsync: createPayment } = useCreatePayment(treatmentPlanId)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DraftPayment>({
    resolver: zodResolver(draftPaymentSchema),
    defaultValues: { paidOn: today() },
  })

  const onSubmit = handleSubmit(async (draft) => {
    try {
      await createPayment(draft)
      reset()
      onSaved()
    } catch (error) {
      showApiError(error, setError)
    }
  })

  return (
    <form
      noValidate
      aria-label="Registrar un pago"
      onSubmit={(event) => void onSubmit(event)}
      className="space-y-4 rounded-lg border border-line bg-surface p-4"
    >
      <div className="grid items-start gap-4 sm:grid-cols-3">
        <TextField
          label="Monto"
          required
          inputMode="decimal"
          hint={`Hasta ${formatPrice(due)}`}
          error={errors.amount?.message}
          {...register('amount', { setValueAs: parsePrice })}
        />
        <SelectField
          label="Medio de pago"
          required
          error={errors.method?.message}
          {...register('method')}
        >
          <option value="">Elegí el medio</option>
          {paymentMethods.map((method) => (
            <option key={method} value={method}>
              {methodLabels[method]}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Fecha"
          type="date"
          required
          max={today()}
          error={errors.paidOn?.message}
          {...register('paidOn')}
        />
      </div>
      {errors.root && (
        <p role="alert" className="text-danger">
          {errors.root.message}
        </p>
      )}
      <button type="submit" disabled={isSubmitting} className={primaryButton}>
        {isSubmitting ? 'Guardando…' : 'Registrar pago'}
      </button>
    </form>
  )
}
