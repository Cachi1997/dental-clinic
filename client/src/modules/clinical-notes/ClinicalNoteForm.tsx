import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import {
  clinicalNoteCorrectionSchema,
  draftClinicalNoteSchema,
  teeth,
  type ClinicalNote,
  type DraftClinicalNote,
  type TreatmentPlan,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { SelectField, TextAreaField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { showApiError } from '../../lib/form-errors'
import { formatTooth, itemOptions } from './clinical-notes.format'
import { useSaveClinicalNote } from './clinical-notes.queries'

// Only a correction has a reason.
type FormInput = z.input<typeof draftClinicalNoteSchema> & {
  correctionReason?: string
}
type FormOutput = DraftClinicalNote & { correctionReason?: string }

const toothGroups = [
  { label: 'Dientes permanentes', dentition: 'PERMANENT' },
  { label: 'Dientes de leche', dentition: 'PRIMARY' },
] as const

const optionalNumber = (value: string | number | null) =>
  value ? Number(value) : null

type ClinicalNoteFormProps = {
  patientId: number
  plans: TreatmentPlan[]
  // When correcting one.
  note?: ClinicalNote
  onClose: () => void
}

export function ClinicalNoteForm({
  patientId,
  plans,
  note,
  onClose,
}: ClinicalNoteFormProps) {
  const { mutateAsync: saveNote } = useSaveClinicalNote(patientId, note?.id)
  const schema: z.ZodType<FormOutput, FormInput> = note
    ? clinicalNoteCorrectionSchema
    : draftClinicalNoteSchema
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: note && {
      description: note.description,
      toothCode: note.toothCode,
      instructions: note.instructions,
      treatmentPlanItemId: note.treatmentPlanItem?.id,
    },
  })
  const items = itemOptions(plans, note?.treatmentPlanItem)

  const onSubmit = handleSubmit(async (draft) => {
    try {
      await saveNote(draft)
      onClose()
    } catch (error) {
      showApiError(error, setError)
    }
  })

  return (
    <form
      noValidate
      aria-label={note ? 'Corregir la atención' : 'Registrar una atención'}
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-2xl space-y-5"
    >
      <TextAreaField
        label="Qué se hizo"
        required
        autoFocus
        rows={4}
        error={errors.description?.message}
        {...register('description')}
      />
      <SelectField
        label="Pieza"
        error={errors.toothCode?.message}
        {...register('toothCode', { setValueAs: optionalNumber })}
      >
        <option value="">Ninguna en particular</option>
        {toothGroups.map(({ label, dentition }) => (
          <optgroup key={dentition} label={label}>
            {teeth
              .filter((tooth) => tooth.dentition === dentition)
              .map(({ code }) => (
                <option key={code} value={code}>
                  {formatTooth(code)}
                </option>
              ))}
          </optgroup>
        ))}
      </SelectField>
      <TextAreaField
        label="Indicaciones para el paciente"
        error={errors.instructions?.message}
        {...register('instructions')}
      />
      {items.length > 0 && (
        <SelectField
          label="Prestación del presupuesto"
          hint="Queda marcada como realizada."
          error={errors.treatmentPlanItemId?.message}
          {...register('treatmentPlanItemId', { setValueAs: optionalNumber })}
        >
          <option value="">Ninguna</option>
          {items.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </SelectField>
      )}
      {note ? (
        <TextAreaField
          label="Por qué lo corregís"
          required
          rows={2}
          hint="La versión anterior no se borra: queda en la historia."
          error={errors.correctionReason?.message}
          {...register('correctionReason')}
        />
      ) : (
        <p className="text-sm text-muted">
          Se guarda con tu nombre y la hora de ahora. Después no se puede
          borrar, solo corregir dejando el motivo.
        </p>
      )}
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
