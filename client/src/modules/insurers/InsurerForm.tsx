import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import type { z } from 'zod'
import { draftInsurerSchema, type DraftInsurer } from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { CheckboxField, TextField } from '../../components/fields'
import { showApiError } from '../../lib/form-errors'

type InsurerFormProps = {
  defaultValues: DraftInsurer
  onSave: (draft: DraftInsurer) => Promise<void>
  cancelTo: string
}

export function InsurerForm({
  defaultValues,
  onSave,
  cancelTo,
}: InsurerFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof draftInsurerSchema>, unknown, DraftInsurer>({
    resolver: zodResolver(draftInsurerSchema),
    defaultValues,
  })

  const onSubmit = handleSubmit(async (draft) => {
    try {
      await onSave(draft)
    } catch (error) {
      showApiError(error, setError, 'name')
    }
  })

  return (
    <form
      noValidate
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-md space-y-5"
    >
      <TextField
        label="Nombre"
        required
        error={errors.name?.message}
        {...register('name')}
      />
      <TextField
        label="Teléfono"
        type="tel"
        error={errors.phone?.message}
        {...register('phone')}
      />
      <CheckboxField
        label="Tiene convenio con el consultorio"
        hint="Sin convenio, sus pacientes pagan como particulares."
        error={errors.hasAgreement?.message}
        {...register('hasAgreement')}
      />
      <TextField
        label="Convenio desde"
        type="date"
        error={errors.agreementSince?.message}
        // An empty date input gives '', which is not a valid date.
        {...register('agreementSince', {
          setValueAs: (value: string | null) => value || null,
        })}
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
        <Link to={cancelTo} className={secondaryButton}>
          Cancelar
        </Link>
      </div>
    </form>
  )
}
