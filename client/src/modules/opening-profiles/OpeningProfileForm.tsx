import { useRef } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useFieldArray, useForm, type UseFormReturn } from 'react-hook-form'
import { Link } from 'react-router'
import type { z } from 'zod'
import {
  draftOpeningProfileSchema,
  MAX_RANGES_PER_DAY,
  type DraftOpeningProfile,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { TextField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { TimeField } from '../../components/TimeField'
import { showApiError } from '../../lib/form-errors'
import { weekdayNames } from './opening-profiles.format'

const linkButton =
  'cursor-pointer rounded-sm py-1 text-sm font-medium text-brand hover:underline'

type FormValues = z.input<typeof draftOpeningProfileSchema>

type OpeningProfileFormProps = {
  defaultValues: DraftOpeningProfile
  // The default profile has no dates.
  isDefault?: boolean
  onSave: (draft: DraftOpeningProfile) => Promise<void>
  cancelTo: string
}

export function OpeningProfileForm({
  defaultValues,
  isDefault = false,
  onSave,
  cancelTo,
}: OpeningProfileFormProps) {
  const form = useForm<FormValues, unknown, DraftOpeningProfile>({
    resolver: zodResolver(draftOpeningProfileSchema),
    defaultValues,
  })
  const { register } = form
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (draft) => {
    try {
      await onSave(draft)
    } catch (error) {
      showApiError(error, form.setError, 'name')
    }
  })

  // An empty date input gives '', which is not a valid date.
  const setValueAs = (value: string | null) => value || null

  return (
    <form
      noValidate
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-2xl space-y-5"
    >
      <TextField
        label="Nombre"
        required
        error={errors.name?.message}
        {...register('name')}
      />
      {isDefault ? (
        <p className="text-muted">
          Es el perfil por defecto: se usa todas las semanas, salvo en las
          fechas de otro perfil.
        </p>
      ) : (
        <div>
          <div className="grid items-start gap-5 sm:grid-cols-2">
            <TextField
              label="Desde el día"
              type="date"
              error={errors.startsOn?.message}
              {...register('startsOn', { setValueAs, deps: 'endsOn' })}
            />
            <TextField
              label="Hasta el día"
              type="date"
              error={errors.endsOn?.message}
              {...register('endsOn', { setValueAs, deps: 'startsOn' })}
            />
          </div>
          <p className="mt-2 text-sm text-muted">
            Esos días reemplaza al perfil por defecto. Sin fechas, queda
            guardado para usarlo después.
          </p>
        </div>
      )}
      <div className="divide-y divide-line rounded-lg border border-line bg-surface">
        {defaultValues.days.map(({ weekday }, index) => (
          <DayFields key={weekday} form={form} index={index} />
        ))}
      </div>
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

type DayFieldsProps = {
  form: UseFormReturn<FormValues, unknown, DraftOpeningProfile>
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
