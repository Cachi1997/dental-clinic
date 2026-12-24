import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import {
  draftProcedureSchema,
  type DraftProcedure,
  type Procedure,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { CheckboxField, SelectField, TextField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { showApiError } from '../../lib/form-errors'
import { parsePrice } from '../../lib/price'
import {
  durationsWith,
  formatDuration,
} from '../appointments/appointments.format'
import { useSaveProcedure } from './procedures.queries'

type ProcedureFormProps = {
  // Missing when the procedure is new.
  procedure?: Procedure
  onClose: () => void
}

export function ProcedureForm({ procedure, onClose }: ProcedureFormProps) {
  const { mutateAsync: saveProcedure } = useSaveProcedure(procedure?.id)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof draftProcedureSchema>, unknown, DraftProcedure>({
    resolver: zodResolver(draftProcedureSchema),
    defaultValues: procedure ?? {
      durationMinutes: 30,
      description: null,
      isActive: true,
    },
  })

  const onSubmit = handleSubmit(async (draft) => {
    try {
      await saveProcedure(draft)
      onClose()
    } catch (error) {
      showApiError(error, setError, 'name')
    }
  })

  return (
    <form
      noValidate
      aria-label={procedure ? `Editar ${procedure.name}` : 'Nueva prestación'}
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-md space-y-5"
    >
      <TextField
        label="Nombre"
        required
        autoFocus
        error={errors.name?.message}
        {...register('name')}
      />
      <TextField
        label="Precio"
        required
        inputMode="decimal"
        hint="En pesos. Por ejemplo: 25.000"
        error={errors.price?.message}
        {...register('price', { setValueAs: parsePrice })}
      />
      <SelectField
        label="Duración"
        required
        error={errors.durationMinutes?.message}
        {...register('durationMinutes', { valueAsNumber: true })}
      >
        {durationsWith(procedure?.durationMinutes).map((minutes) => (
          <option key={minutes} value={minutes}>
            {formatDuration(minutes)}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Descripción"
        error={errors.description?.message}
        {...register('description')}
      />
      <CheckboxField label="Activa" {...register('isActive')} />
      <FormActions
        error={errors.root?.message}
        isSubmitting={isSubmitting}
        cancel={
          <button type="button" onClick={onClose} className={secondaryButton}>
            Cancelar
          </button>
        }
      />
    </form>
  )
}
