import { useState } from 'react'
import { useController, type UseFormReturn } from 'react-hook-form'
import type { z } from 'zod'
import type { DraftPatient, draftPatientSchema } from '@dental-clinic/shared'
import { SelectField, TextField } from '../../components/fields'
import { Loading, QueryError } from '../../components/QueryStatus'
import { useInsurers, usePlans } from '../insurers/insurers.queries'

export type PatientFormValues = z.input<typeof draftPatientSchema>

type PlanFieldsProps = {
  form: UseFormReturn<PatientFormValues, unknown, DraftPatient>
  initialInsurerId: number | null
}

// An insurer is chosen but its plan is not. No plan has id 0, so the schema
// rejects it. With null the patient would be saved as private by mistake.
const PLAN_NOT_CHOSEN = 0

// The patient only stores the plan. The insurer is chosen first to know which
// plans to offer, so it is kept here and not in the form values.
export function PlanFields({ form, initialInsurerId }: PlanFieldsProps) {
  const [insurerId, setInsurerId] = useState(initialInsurerId)
  const { data: insurers, error, isFetching, refetch } = useInsurers()
  const { register, setValue, clearErrors, formState } = form

  if (!insurers) {
    return error ? (
      <QueryError
        error={error}
        isRetrying={isFetching}
        onRetry={() => void refetch()}
      />
    ) : (
      <Loading>Cargando obras sociales…</Loading>
    )
  }

  const changeInsurer = (value: string) => {
    setInsurerId(value ? Number(value) : null)
    // The plan and the member number belong to the previous insurer.
    setValue('insurancePlanId', value ? PLAN_NOT_CHOSEN : null)
    setValue('memberNumber', null)
    clearErrors(['insurancePlanId', 'memberNumber'])
  }

  return (
    <>
      <SelectField
        label="Obra social"
        required
        value={insurerId ?? ''}
        onChange={(event) => changeInsurer(event.target.value)}
      >
        <option value="">Particular (sin obra social)</option>
        {insurers.map(({ id, name, hasAgreement }) => (
          <option key={id} value={id}>
            {hasAgreement ? name : `${name} (sin convenio)`}
          </option>
        ))}
      </SelectField>

      {insurerId !== null && (
        <>
          <PlanSelect key={insurerId} form={form} insurerId={insurerId} />
          <TextField
            label="Número de afiliado"
            required
            error={formState.errors.memberNumber?.message}
            {...register('memberNumber')}
          />
        </>
      )}
    </>
  )
}

function PlanSelect({
  form,
  insurerId,
}: Pick<PlanFieldsProps, 'form'> & { insurerId: number }) {
  const { data: plans, error, isFetching, refetch } = usePlans(insurerId)
  // Controlled, because the options arrive after the value.
  const {
    field: { ref, name, value, onChange, onBlur },
    fieldState,
  } = useController({
    control: form.control,
    name: 'insurancePlanId',
  })

  if (!plans && error) {
    return (
      <QueryError
        error={error}
        isRetrying={isFetching}
        onRetry={() => void refetch()}
      />
    )
  }

  // A patient keeps the plan they already have, even if it is now inactive.
  const savedPlanId = form.formState.defaultValues?.insurancePlanId
  const options = plans?.filter(
    ({ id, isActive }) => isActive || id === savedPlanId,
  )

  return (
    <SelectField
      label="Plan"
      required
      disabled={!options}
      hint={
        options?.length === 0
          ? 'Esta obra social no tiene planes activos. Cargalos en Obras sociales.'
          : undefined
      }
      error={fieldState.error?.message}
      ref={ref}
      name={name}
      value={options ? (value ?? PLAN_NOT_CHOSEN) : PLAN_NOT_CHOSEN}
      onChange={(event) => onChange(Number(event.target.value))}
      onBlur={onBlur}
    >
      <option value={PLAN_NOT_CHOSEN}>
        {options ? 'Elegí un plan' : 'Cargando planes…'}
      </option>
      {options?.map(({ id, code, isActive }) => (
        <option key={id} value={id}>
          {isActive ? code : `${code} (inactivo)`}
        </option>
      ))}
    </SelectField>
  )
}
