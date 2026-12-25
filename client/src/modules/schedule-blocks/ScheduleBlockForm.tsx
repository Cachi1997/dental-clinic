import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import {
  repeatedTimes,
  type NewScheduleBlock,
  type Practitioner,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { CheckboxField, SelectField, TextField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { TimeField } from '../../components/TimeField'
import { showApiError } from '../../lib/form-errors'
import { blockFormSchema, type BlockFormValues } from './block-form'

type ScheduleBlockFormProps = {
  practitioners: Practitioner[]
  defaultValues: BlockFormValues
  // Only a new one. After that, each week is another block.
  canRepeat?: boolean
  onSave: (draft: NewScheduleBlock) => Promise<void>
  cancelTo: string
}

export function ScheduleBlockForm({
  practitioners,
  defaultValues,
  canRepeat = false,
  onSave,
  cancelTo,
}: ScheduleBlockFormProps) {
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BlockFormValues, unknown, NewScheduleBlock>({
    resolver: zodResolver(blockFormSchema),
    defaultValues,
  })
  const values = useWatch({ control }) as BlockFormValues
  const { isAllDay, repeats } = values
  const { data } = blockFormSchema.safeParse(values)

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
      {canRepeat && (
        <CheckboxField
          label="Se repite todas las semanas"
          {...register('repeats')}
        />
      )}
      {repeats && (
        <div className="max-w-xs">
          <TextField
            label="Repetir hasta el día"
            type="date"
            required
            hint={
              data
                ? `Se van a cargar ${repeatedTimes(data).length} bloqueos, uno por semana.`
                : 'Hasta un año.'
            }
            error={errors.repeatUntil?.message}
            {...register('repeatUntil', {
              setValueAs: (value: string | null) => value || null,
            })}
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
