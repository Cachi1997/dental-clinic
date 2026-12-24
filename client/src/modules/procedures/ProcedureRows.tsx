import { useImperativeHandle, useRef, useState, type Ref } from 'react'
import type { FieldErrors } from 'react-hook-form'
import {
  MAX_PROCEDURE_QUANTITY,
  type Procedure,
  type ProcedureQuantity,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { SelectField } from '../../components/fields'

type ProcedureRowsProps = {
  procedures: Procedure[]
  value: ProcedureQuantity[]
  onChange: (value: ProcedureQuantity[]) => void
  // What the options say next to the name, such as the price.
  describe: (procedure: Procedure) => string
  required?: boolean
  errors?: FieldErrors<{ procedures: ProcedureQuantity[] }>['procedures']
  // For the form to move the focus here when something is missing.
  ref?: Ref<{ focus: () => void }>
}

// The option of a row where nothing is chosen yet.
const NONE = 0

const quantities = Array.from(
  { length: MAX_PROCEDURE_QUANTITY },
  (_, index) => index + 1,
)

// Chooses procedures with their quantity, one in each row.
export function ProcedureRows({
  procedures,
  value,
  onChange,
  describe,
  required = false,
  errors,
  ref,
}: ProcedureRowsProps) {
  const rowsRef = useRef<HTMLFieldSetElement>(null)
  const addRef = useRef<HTMLButtonElement>(null)
  // The rows that are there from the beginning do not take the focus.
  const [hasAdded, setHasAdded] = useState(false)

  useImperativeHandle(ref, () => ({
    focus: () => {
      const selects = rowsRef.current?.querySelectorAll('select') ?? []
      const empty = [...selects].find((select) => select.value === String(NONE))
      ;(empty ?? addRef.current)?.focus()
    },
  }))

  const change = (index: number, next: Partial<ProcedureQuantity>) =>
    onChange(
      value.map((item, position) =>
        position === index ? { ...item, ...next } : item,
      ),
    )
  const chosen = value.map(({ procedureId }) => procedureId)
  const isFull = value.length >= procedures.length
  const error = errors?.root?.message ?? errors?.message

  return (
    <fieldset ref={rowsRef} className="space-y-3">
      <legend className="mb-1 font-medium">
        Prestaciones
        {!required && (
          <span className="font-normal text-muted"> (opcional)</span>
        )}
      </legend>
      {value.map(({ procedureId, quantity }, index) => (
        <div key={index} className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 grow basis-full sm:basis-0">
            <SelectField
              label="Prestación"
              required
              autoFocus={hasAdded && index === value.length - 1}
              error={errors?.[index]?.procedureId?.message}
              value={procedureId}
              onChange={({ target }) =>
                change(index, { procedureId: Number(target.value) })
              }
            >
              <option value={NONE}>Elegí una prestación</option>
              {/* Each one goes in a single row, with its quantity. */}
              {procedures.map((procedure) => (
                <option
                  key={procedure.id}
                  value={procedure.id}
                  disabled={
                    procedure.id !== procedureId &&
                    chosen.includes(procedure.id)
                  }
                >
                  {procedure.name} ({describe(procedure)})
                </option>
              ))}
            </SelectField>
          </div>
          <div className="w-24">
            <SelectField
              label="Cantidad"
              required
              error={errors?.[index]?.quantity?.message}
              value={quantity}
              onChange={({ target }) =>
                change(index, { quantity: Number(target.value) })
              }
            >
              {quantities.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </SelectField>
          </div>
          <button
            type="button"
            aria-label={`Quitar la prestación ${index + 1}`}
            onClick={() => {
              onChange(value.filter((_, position) => position !== index))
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
            if (isFull) return
            setHasAdded(true)
            onChange([...value, { procedureId: NONE, quantity: 1 }])
          }}
          aria-disabled={isFull}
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
