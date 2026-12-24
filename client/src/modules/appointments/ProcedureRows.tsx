import { useRef } from 'react'
import {
  useFieldArray,
  type Control,
  type FieldErrors,
  type UseFormGetValues,
  type UseFormRegister,
} from 'react-hook-form'
import {
  MAX_PROCEDURE_QUANTITY,
  type DraftAppointment,
  type Procedure,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { SelectField } from '../../components/fields'
import type { AppointmentFormValues } from './AppointmentForm'
import { formatDuration } from './appointments.format'

type Items = DraftAppointment['procedures']

type ProcedureRowsProps = {
  procedures: Procedure[]
  // The current values of the rows.
  items: Items
  control: Control<AppointmentFormValues, unknown, DraftAppointment>
  register: UseFormRegister<AppointmentFormValues>
  getValues: UseFormGetValues<AppointmentFormValues>
  errors: FieldErrors<AppointmentFormValues>['procedures']
  onItemsChange: (items: Items) => void
}

// The option of a row where nothing is chosen yet.
const NONE = 0

const quantities = Array.from(
  { length: MAX_PROCEDURE_QUANTITY },
  (_, index) => index + 1,
)

export function ProcedureRows({
  procedures,
  items,
  control,
  register,
  getValues,
  errors,
  onItemsChange,
}: ProcedureRowsProps) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'procedures',
  })
  const addRef = useRef<HTMLButtonElement>(null)

  const options = {
    valueAsNumber: true,
    onChange: () => onItemsChange(getValues('procedures')),
  } as const
  const chosen = items.map(({ procedureId }) => procedureId)
  const error = errors?.root?.message ?? errors?.message

  return (
    <fieldset className="space-y-3">
      <legend className="mb-1 font-medium">
        Prestaciones <span className="font-normal text-muted">(opcional)</span>
      </legend>
      {fields.map((field, index) => (
        <div key={field.id} className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 grow basis-full sm:basis-0">
            <SelectField
              label="Prestación"
              required
              error={errors?.[index]?.procedureId?.message}
              {...register(`procedures.${index}.procedureId`, options)}
            >
              <option value={NONE}>Elegí una prestación</option>
              {/* Each one goes in a single row, with its quantity. The ones in
                  other rows are disabled and not left out: a select loses its
                  value if its option disappears, even for a moment. */}
              {procedures.map(({ id, name, durationMinutes }) => (
                <option
                  key={id}
                  value={id}
                  disabled={id !== chosen[index] && chosen.includes(id)}
                >
                  {name} ({formatDuration(durationMinutes)})
                </option>
              ))}
            </SelectField>
          </div>
          <div className="w-24">
            <SelectField
              label="Cantidad"
              required
              error={errors?.[index]?.quantity?.message}
              {...register(`procedures.${index}.quantity`, options)}
            >
              {quantities.map((quantity) => (
                <option key={quantity} value={quantity}>
                  {quantity}
                </option>
              ))}
            </SelectField>
          </div>
          <button
            type="button"
            aria-label={`Quitar la prestación ${index + 1}`}
            onClick={() => {
              remove(index)
              onItemsChange(items.filter((_, item) => item !== index))
              // This button disappears, so the focus needs another place.
              addRef.current?.focus()
            }}
            // As high as the fields, under their labels.
            className={`${secondaryButton} mt-7`}
          >
            Quitar
          </button>
        </div>
      ))}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {procedures.length > 0 ? (
        <button
          ref={addRef}
          type="button"
          // Not disabled, because it would lose the focus.
          onClick={() => {
            if (fields.length < procedures.length) {
              append({ procedureId: NONE, quantity: 1 })
            }
          }}
          aria-disabled={fields.length >= procedures.length}
          className={`${secondaryButton} aria-disabled:cursor-default aria-disabled:opacity-60`}
        >
          Agregar prestación
        </button>
      ) : (
        <p className="text-muted">
          Cuando cargues prestaciones en el catálogo, las vas a poder elegir
          acá.
        </p>
      )}
    </fieldset>
  )
}
