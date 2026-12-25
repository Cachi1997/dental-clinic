import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import {
  voidPatientFileSchema,
  type PatientFile,
  type VoidPatientFile,
} from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { TextField } from '../../components/fields'
import { showApiError } from '../../lib/form-errors'
import { useVoidFile } from './patient-files.queries'

type VoidFormProps = {
  patientId: number
  file: PatientFile
  onVoided: () => void
  onClose: () => void
}

export function VoidForm({
  patientId,
  file,
  onVoided,
  onClose,
}: VoidFormProps) {
  const { mutateAsync: voidFile } = useVoidFile(patientId, file.id)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<VoidPatientFile>({
    resolver: zodResolver(voidPatientFileSchema),
  })

  const onSubmit = handleSubmit(async (draft) => {
    try {
      await voidFile(draft)
      onVoided()
    } catch (error) {
      showApiError(error, setError)
    }
  })

  return (
    <form
      noValidate
      aria-label="Anular el archivo"
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-2xl space-y-4"
    >
      <TextField
        label="Por qué lo anulás"
        required
        autoFocus
        hint="Por ejemplo: es de otro paciente. No se borra: queda aparte, con el motivo, y no se puede deshacer."
        error={errors.reason?.message}
        {...register('reason')}
      />
      {errors.root && (
        <p role="alert" className="text-danger">
          {errors.root.message}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={isSubmitting} className={primaryButton}>
          {isSubmitting ? 'Anulando…' : 'Anular el archivo'}
        </button>
        <button type="button" onClick={onClose} className={secondaryButton}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
