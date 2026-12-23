import { useRef } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useFieldArray, useForm, type UseFormReturn } from 'react-hook-form'
import {
  draftOpeningHoursSchema,
  MAX_RANGES_PER_DAY,
  type OpeningHours,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { FormActions } from '../../components/FormActions'
import { TimeField } from '../../components/TimeField'
import { showApiError } from '../../lib/form-errors'
import { weekdayNames } from './opening-hours.format'
import { useSaveOpeningHours } from './opening-hours.queries'

const linkButton =
  'cursor-pointer rounded-sm py-1 text-sm font-medium text-brand hover:underline'

export function OpeningHoursForm({ hours }: { hours: OpeningHours }) {
  const { mutateAsync: save, isSuccess } = useSaveOpeningHours()
  const form = useForm<OpeningHours>({
    resolver: zodResolver(draftOpeningHoursSchema),
    defaultValues: hours,
  })
  const { errors, isDirty, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (draft) => {
    try {
      // The API returns the ranges of each day in order.
      form.reset(await save(draft))
    } catch (error) {
      showApiError(error, form.setError, 'days')
    }
  })

  return (
    <form
      noValidate
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-2xl space-y-5"
    >
      <p className="text-muted">
        La agenda muestra cada día en estos horarios. Si cerrás al mediodía,
        cargá dos en el mismo día, que es el máximo. Los turnos ya dados no
        cambian.
      </p>
      <div className="divide-y divide-line rounded-lg border border-line bg-surface">
        {hours.days.map(({ weekday }, index) => (
          <DayFields key={weekday} form={form} index={index} />
        ))}
      </div>
      <FormActions
        error={errors.root?.message}
        isSubmitting={isSubmitting}
        cancel={
          isDirty && (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => form.reset()}
              className={secondaryButton}
            >
              Descartar cambios
            </button>
          )
        }
      />
      <p role="status">{isSuccess && !isDirty && 'Horarios guardados.'}</p>
    </form>
  )
}

type DayFieldsProps = {
  form: UseFormReturn<OpeningHours>
  // The position of the day in the week, from 0.
  index: number
}

function DayFields({ form, index }: DayFieldsProps) {
  const { control, register, getValues, formState } = form
  const name = `days.${index}.ranges` as const
  const { fields, append, remove, replace } = useFieldArray({ control, name })
  const fieldset = useRef<HTMLFieldSetElement>(null)
  const { days } = getValues()
  const day = weekdayNames[days[index].weekday]
  const previous = index > 0 ? days[index - 1] : null
  const errors = formState.errors.days?.[index]?.ranges

  return (
    <fieldset
      ref={fieldset}
      tabIndex={-1}
      className="px-4 py-4 sm:grid sm:grid-cols-[8rem_1fr] sm:px-5"
    >
      {/* A legend does not follow the grid, so the visible name is a copy. */}
      <legend className="sr-only first-letter:uppercase">{day}</legend>
      <p aria-hidden="true" className="font-medium first-letter:uppercase">
        {day}
      </p>
      <div>
        {fields.length === 0 && <p className="text-muted">Cerrado</p>}
        <ul className="space-y-3">
          {fields.map((field, position) => (
            <li key={field.id} className="flex items-start gap-3">
              {(['start', 'end'] as const).map((side) => (
                <div key={side} className="min-w-0 flex-1">
                  <TimeField
                    label={side === 'start' ? 'Desde' : 'Hasta'}
                    required
                    error={errors?.[position]?.[side]?.message}
                    {...register(`${name}.${position}.${side}`, {
                      // Changing one time can fix the error of another one.
                      deps: name,
                    })}
                  />
                </div>
              ))}
              <button
                type="button"
                aria-label={`Quitar el horario ${position + 1} del ${day}`}
                onClick={() => {
                  remove(position)
                  // This button disappears, so the focus needs another place.
                  fieldset.current?.focus()
                }}
                className={`mt-9 ${linkButton}`}
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex flex-wrap gap-x-5">
          {fields.length < MAX_RANGES_PER_DAY && (
            <button
              type="button"
              onClick={() => append({ start: '', end: '' })}
              className={linkButton}
            >
              Agregar horario
              <span className="sr-only"> el {day}</span>
            </button>
          )}
          {previous && (
            <button
              type="button"
              onClick={() =>
                replace(
                  getValues(`days.${index - 1}.ranges`).map((range) => ({
                    ...range,
                  })),
                )
              }
              className={linkButton}
            >
              Copiar {weekdayNames[previous.weekday]}
              <span className="sr-only"> en {day}</span>
            </button>
          )}
        </div>
      </div>
    </fieldset>
  )
}
