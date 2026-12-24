import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import type { DraftScheduleBlock, Practitioner } from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { CheckboxField, SelectField, TextField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { TimeField } from '../../components/TimeField'
import { showApiError } from '../../lib/form-errors'
import { blockFormSchema, type BlockFormValues } from './block-form'

type ScheduleBlockFormProps = {
  practitioners: Practitioner[]
  defaultValues: BlockFormValues
  onSave: (draft: DraftScheduleBlock) => Promise<void>
  cancelTo: string
}

export function ScheduleBlockForm({
  practitioners,
  defaultValues,
  onSave,
  cancelTo,
}: ScheduleBlockFormProps) {
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BlockFormValues, unknown, DraftScheduleBlock>({
    resolver: zodResolver(blockFormSchema),
    defaultValues,
  })
  const isAllDay = useWatch({ control, name: 'isAllDay' })

  const onSubmit = handleSubmit(async (draft) => {
    try {
      await onSave(draft)
    } catch (error) {
      showApiError(error, setError, 'startsOn')
    }
  })

  return (
    <form
      noValidate
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-2xl space-y-5"
    >
      <SelectField
        label="Para"
        required
        error={errors.practitionerId?.message}
        {...register('practitionerId', {
          setValueAs: (value: string | number | null) => Number(value) || null,
        })}
      >
        <option value="">Todo el consultorio</option>
        {practitioners.map(({ id, firstName, lastName }) => (
          <option key={id} value={id}>
            {lastName}, {firstName}
          </option>
        ))}
      </SelectField>
      <CheckboxField label="Todo el día" {...register('isAllDay')} />
      {isAllDay ? (
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <TextField
            key="first-day"
            label="Desde el día"
            type="date"
            required
            error={errors.startsOn?.message}
            {...register('startsOn', { deps: 'endsOn' })}
          />
          <TextField
            label="Hasta el día"
            type="date"
            hint="Sin esta fecha, es un solo día."
            error={errors.endsOn?.message}
            {...register('endsOn', {
              // An empty date input gives '', which is not a valid date.
              setValueAs: (value: string | null) => value || null,
            })}
          />
        </div>
      ) : (
        <div className="grid items-start gap-5 sm:grid-cols-3">
          <TextField
            key="day"
            label="Fecha"
            type="date"
            required
            error={errors.startsOn?.message}
            {...register('startsOn')}
          />
          <TimeField
            label="Desde"
            required
            error={errors.startTime?.message}
            {...register('startTime', { deps: 'endTime' })}
          />
          <TimeField
            label="Hasta"
            required
            error={errors.endTime?.message}
            {...register('endTime')}
          />
        </div>
      )}
      <TextField
        label="Motivo"
        hint="Por ejemplo: vacaciones, feriado o curso."
        error={errors.reason?.message}
        {...register('reason')}
      />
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
