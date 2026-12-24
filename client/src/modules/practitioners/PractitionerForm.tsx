import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import {
  documentTypes,
  draftPractitionerSchema,
  type DraftPractitioner,
  type Practitioner,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { CheckboxField, SelectField, TextField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { showApiError } from '../../lib/form-errors'
import { documentLabels } from '../../lib/format-document'
import { useSavePractitioner } from './practitioners.queries'

type PractitionerFormProps = {
  // Missing when the practitioner is new.
  practitioner?: Practitioner
  onClose: () => void
}

const newPractitioner: DraftPractitioner = {
  firstName: '',
  lastName: '',
  documentType: 'DNI',
  documentNumber: '',
  licenseNumber: '',
  isActive: true,
}

export function PractitionerForm({
  practitioner,
  onClose,
}: PractitionerFormProps) {
  const { mutateAsync: savePractitioner } = useSavePractitioner(
    practitioner?.id,
  )
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<
    z.input<typeof draftPractitionerSchema>,
    unknown,
    DraftPractitioner
  >({
    resolver: zodResolver(draftPractitionerSchema),
    defaultValues: practitioner
      ? { ...practitioner, licenseNumber: practitioner.licenseNumber ?? '' }
      : newPractitioner,
  })

  const onSubmit = handleSubmit(async (draft) => {
    try {
      await savePractitioner(draft)
      onClose()
    } catch (error) {
      showApiError(error, setError, 'documentNumber')
    }
  })

  return (
    <form
      noValidate
      aria-label={practitioner ? 'Editar profesional' : 'Nuevo profesional'}
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-2xl space-y-5"
    >
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <TextField
          label="Nombre"
          required
          autoFocus
          error={errors.firstName?.message}
          {...register('firstName')}
        />
        <TextField
          label="Apellido"
          required
          error={errors.lastName?.message}
          {...register('lastName')}
        />
        <SelectField
          label="Tipo de documento"
          required
          error={errors.documentType?.message}
          {...register('documentType')}
        >
          {documentTypes.map((type) => (
            <option key={type} value={type}>
              {documentLabels[type]}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Número de documento"
          required
          error={errors.documentNumber?.message}
          {...register('documentNumber')}
        />
        <TextField
          label="Matrícula"
          hint="Sale en los presupuestos impresos. Por ejemplo, MN 12345."
          error={errors.licenseNumber?.message}
          {...register('licenseNumber')}
        />
      </div>
      <CheckboxField
        label="Activo"
        hint="A un profesional inactivo no se le pueden dar turnos nuevos. Los que ya tiene se conservan."
        error={errors.isActive?.message}
        {...register('isActive')}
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
