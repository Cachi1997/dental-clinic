import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import {
  draftChairSchema,
  type Chair,
  type DraftChair,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { TextField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { showApiError } from '../../lib/form-errors'
import { useSaveChair } from './chairs.queries'

type ChairFormProps = {
  // Missing when the chair is new.
  chair?: Chair
  onClose: () => void
}

export function ChairForm({ chair, onClose }: ChairFormProps) {
  const { mutateAsync: saveChair } = useSaveChair(chair?.id)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof draftChairSchema>, unknown, DraftChair>({
    resolver: zodResolver(draftChairSchema),
    defaultValues: chair ?? { location: null, description: null },
  })

  const onSubmit = handleSubmit(async (draft) => {
    try {
      await saveChair(draft)
      onClose()
    } catch (error) {
      showApiError(error, setError, 'number')
    }
  })

  return (
    <form
      noValidate
      aria-label={chair ? `Editar el sillón ${chair.number}` : 'Nuevo sillón'}
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-md space-y-5"
    >
      <TextField
        label="Número"
        required
        autoFocus
        inputMode="numeric"
        error={errors.number?.message}
        {...register('number', { valueAsNumber: true })}
      />
      <TextField
        label="Ubicación"
        error={errors.location?.message}
        {...register('location')}
      />
      <TextField
        label="Descripción"
        error={errors.description?.message}
        {...register('description')}
      />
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
