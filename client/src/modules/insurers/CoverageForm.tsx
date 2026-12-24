import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form'
import { Link } from 'react-router'
import type { z } from 'zod'
import {
  patientShare,
  type Coverage,
  type DraftCoverages,
  type Procedure,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { SelectField, TextField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { ApiError } from '../../lib/api'
import { formatPrice, parsePrice } from '../../lib/price'
import { BulkPercentage } from './BulkPercentage'
import {
  coverageFormSchema,
  isValidRow,
  toCoverage,
  toRow,
  withPercentage,
  type CoverageKind,
} from './coverage-form'

type FormValues = z.input<typeof coverageFormSchema>
type Form = UseFormReturn<FormValues, unknown, DraftCoverages>

const kindLabels: Record<CoverageKind, string> = {
  none: 'No la cubre',
  percentage: 'Porcentaje',
  amount: 'Monto fijo',
}

const columns = 'sm:grid sm:grid-cols-[1fr_10rem_10rem_8rem] sm:gap-x-4'

type CoverageFormProps = {
  procedures: Procedure[]
  coverages: Coverage[]
  onSave: (draft: DraftCoverages) => Promise<void>
  cancelTo: string
}

export function CoverageForm({
  procedures,
  coverages,
  onSave,
  cancelTo,
}: CoverageFormProps) {
  const form = useForm<FormValues, unknown, DraftCoverages>({
    resolver: zodResolver(coverageFormSchema),
    defaultValues: {
      rows: procedures.map((procedure) => toRow(procedure, coverages)),
    },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (draft) => {
    try {
      await onSave(draft)
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      form.setError('root', { message: error.message })
    }
  })

  return (
    <form
      noValidate
      onSubmit={(event) => void onSubmit(event)}
      className="space-y-5"
    >
      <BulkPercentage
        onApply={(percentage) => {
          form.setValue(
            'rows',
            withPercentage(form.getValues('rows'), percentage),
          )
          form.clearErrors()
        }}
      />
      <div className="rounded-lg border border-line bg-surface">
        <div
          aria-hidden
          className={`hidden border-b border-line px-4 py-2 text-sm text-muted ${columns}`}
        >
          <span>Prestación</span>
          <span>Cobertura</span>
          <span>Cuánto cubre</span>
          <span className="text-right">Paga el paciente</span>
        </div>
        <ul className="divide-y divide-line">
          {procedures.map((procedure, index) => (
            <Row
              key={procedure.id}
              procedure={procedure}
              index={index}
              form={form}
              error={errors.rows?.[index]?.value?.message}
            />
          ))}
        </ul>
      </div>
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

type RowProps = {
  procedure: Procedure
  index: number
  form: Form
  error?: string
}

function Row({ procedure, index, form, error }: RowProps) {
  const { control, register, setValue, clearErrors } = form
  const { name, price, isActive } = procedure
  const row = useWatch({ control, name: `rows.${index}` })
  const valueName = `rows.${index}.value` as const

  return (
    <li className={`space-y-3 p-4 sm:items-start sm:space-y-0 ${columns}`}>
      <div className="min-w-0 wrap-anywhere">
        <p className="font-medium">{name}</p>
        <p className="text-sm text-muted">
          {formatPrice(price)}
          {!isActive && ' · Inactiva'}
        </p>
      </div>
      <SelectField
        label={`Cobertura de ${name}`}
        hideLabel
        required
        {...register(`rows.${index}.kind`, {
          // 30 percent is not the same as 30 pesos.
          onChange: () => {
            setValue(valueName, null)
            clearErrors(valueName)
          },
        })}
      >
        {Object.entries(kindLabels).map(([kind, label]) => (
          <option key={kind} value={kind}>
            {label}
          </option>
        ))}
      </SelectField>
      <div>
        {row.kind !== 'none' && (
          <div className="flex items-start gap-2">
            {row.kind === 'amount' && (
              <span aria-hidden className="py-2">
                $
              </span>
            )}
            <div className="grow">
              <TextField
                label={
                  row.kind === 'amount'
                    ? `Monto que cubre de ${name}, en pesos`
                    : `Porcentaje que cubre de ${name}`
                }
                hideLabel
                required
                inputMode="decimal"
                error={error}
                {...register(valueName, { setValueAs: parsePrice })}
              />
            </div>
            {row.kind === 'percentage' && (
              <span aria-hidden className="py-2">
                %
              </span>
            )}
          </div>
        )}
      </div>
      <p className="sm:py-2 sm:text-right">
        <span className="text-muted sm:sr-only">Paga el paciente: </span>
        {isValidRow(row)
          ? formatPrice(patientShare(price, toCoverage(row)))
          : '—'}
      </p>
    </li>
  )
}
