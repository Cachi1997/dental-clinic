import { zodResolver } from '@hookform/resolvers/zod'
import { useController, useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import {
  patientShare,
  paymentMethods,
  singleVisitSchema,
  type Patient,
  type Practitioner,
  type Procedure,
  type SingleVisit,
} from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { SelectField } from '../../components/fields'
import { showApiError } from '../../lib/form-errors'
import { formatPrice } from '../../lib/price'
import { PatientPicker } from '../appointments/PatientPicker'
import {
  describeCoverage,
  formatCovered,
  previewLines,
  type PlanLine,
} from '../treatment-plans/treatment-plans.format'
import { usePatientCoverages } from '../treatment-plans/treatment-plans.queries'
import { methodLabels } from './payments.format'

// The amount is not a field: it comes from the price and the coverage.
const formSchema = singleVisitSchema.omit({ amount: true })
type FormValues = Omit<SingleVisit, 'amount'>

type SingleVisitFormProps = {
  practitioners: Practitioner[]
  procedures: Procedure[]
  // When it starts from the page of a patient.
  patient?: Patient
  onSave: (visit: SingleVisit) => Promise<void>
  cancelTo: string
}

export function SingleVisitForm({
  practitioners,
  procedures,
  patient,
  onSave,
  cancelTo,
}: SingleVisitFormProps) {
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { patientId: patient?.id },
  })
  const {
    field: { ref: patientRef, value, onChange: onPatientChange },
  } = useController({ control, name: 'patientId' })
  // Nothing is chosen at the beginning, whatever the types say.
  const patientId = value as number | undefined
  const procedureId = useWatch({ control, name: 'procedureId' }) as
    number | undefined
  const { data: coverages, error: coveragesError } =
    usePatientCoverages(patientId)

  const line =
    coverages && procedureId
      ? previewLines(
          [{ procedureId, quantity: 1 }],
          procedures,
          coverages.coverages,
        )[0]
      : undefined
  const amount = line && patientShare(line.unitPrice, line)

  const onSubmit = handleSubmit(async (visit) => {
    if (amount === undefined) {
      setError('root', {
        message: 'Todavía no se sabe cuánto cobrar. Esperá un momento.',
      })
      return
    }
    try {
      await onSave({ ...visit, amount })
    } catch (error) {
      showApiError(error, setError)
    }
  })

  return (
    <form
      noValidate
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-xl space-y-5"
    >
      <PatientPicker
        ref={patientRef}
        defaultPatient={patient}
        onChange={onPatientChange}
        error={errors.patientId?.message}
      />
      <SelectField
        label="Profesional"
        required
        error={errors.practitionerId?.message}
        {...register('practitionerId', { valueAsNumber: true })}
      >
        <option value="">Elegí un profesional</option>
        {practitioners.map(({ id, firstName, lastName }) => (
          <option key={id} value={id}>
            {lastName}, {firstName}
          </option>
        ))}
      </SelectField>
      <SelectField
        label="Prestación"
        required
        error={errors.procedureId?.message}
        {...register('procedureId', { valueAsNumber: true })}
      >
        <option value="">Elegí la prestación</option>
        {procedures.map(({ id, name, price }) => (
          <option key={id} value={id}>
            {name} ({formatPrice(price)})
          </option>
        ))}
      </SelectField>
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
      {patientId !== undefined && (
        <div className="rounded-lg border border-line bg-surface p-4">
          {/* Always there, so screen readers announce the text when it
              changes. */}
          <p role="status" className="text-sm text-muted">
            {coverages
              ? describeCoverage(coverages)
              : coveragesError
                ? `No se pudo consultar la cobertura. ${coveragesError.message}`
                : 'Consultando la cobertura…'}
          </p>
          {line && <Amounts line={line} />}
        </div>
      )}
      {amount === 0 && (
        <p role="alert">
          El paciente no tiene que pagar nada, así que no hay nada para cobrar.
        </p>
      )}
      {errors.root && (
        <p role="alert" className="text-danger">
          {errors.root.message}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={isSubmitting || amount === 0}
          className={primaryButton}
        >
          {isSubmitting
            ? 'Cobrando…'
            : amount
              ? `Cobrar ${formatPrice(amount)}`
              : 'Cobrar'}
        </button>
        <Link to={cancelTo} className={secondaryButton}>
          Cancelar
        </Link>
      </div>
    </form>
  )
}

function Amounts({ line }: { line: PlanLine }) {
  const amounts = [
    ['Precio', formatPrice(line.unitPrice)],
    ['Cubre', formatCovered(line)],
    ['Paga el paciente', formatPrice(patientShare(line.unitPrice, line))],
  ]
  return (
    <dl className="mt-3 space-y-1">
      {amounts.map(([label, value]) => (
        <div
          key={label}
          className="flex justify-between gap-4 last:font-semibold"
        >
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
