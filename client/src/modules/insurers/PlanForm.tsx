import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import {
  draftInsurancePlanSchema,
  type DraftInsurancePlan,
  type InsurancePlan,
} from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { CheckboxField, TextField } from '../../components/fields'
import { showApiError } from '../../lib/form-errors'
import { useSavePlan } from './insurers.queries'

type PlanFormProps = {
  insurerId: number
  // Missing when the plan is new.
  plan?: InsurancePlan
  onClose: () => void
}

const newPlan: DraftInsurancePlan = {
  code: '',
  description: null,
  isActive: true,
}

export function PlanForm({ insurerId, plan, onClose }: PlanFormProps) {
  const { mutateAsync: savePlan } = useSavePlan(insurerId, plan?.id)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<
    z.input<typeof draftInsurancePlanSchema>,
    unknown,
    DraftInsurancePlan
  >({
    resolver: zodResolver(draftInsurancePlanSchema),
    defaultValues: plan ?? newPlan,
  })

  const onSubmit = handleSubmit(async (draft) => {
    try {
      await savePlan(draft)
      onClose()
    } catch (error) {
      showApiError(error, setError, 'code')
    }
  })

  return (
    <form
      noValidate
      aria-label={plan ? `Editar el plan ${plan.code}` : 'Nuevo plan'}
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-md space-y-4"
    >
      <TextField
        label="Código"
        required
        autoFocus
        error={errors.code?.message}
        {...register('code')}
      />
      <TextField
        label="Descripción"
        error={errors.description?.message}
        {...register('description')}
      />
      <CheckboxField
        label="Activo"
        hint="Un plan inactivo no se puede asignar a más pacientes. Los que ya lo tienen lo conservan."
        error={errors.isActive?.message}
        {...register('isActive')}
      />

      {errors.root && (
        <p role="alert" className="text-danger">
          {errors.root.message}
        </p>
      )}

      <div className="flex gap-3">
        <button type="submit" disabled={isSubmitting} className={primaryButton}>
          {isSubmitting ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" onClick={onClose} className={secondaryButton}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
