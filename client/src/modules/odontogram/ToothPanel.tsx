import { useState, type SubmitEvent } from 'react'
import {
  surfaceConditions,
  toothConditions,
  toothSurfaces,
  type ToothRecord,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { TextAreaField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { SidePanel } from '../../components/SidePanel'
import { formatTooth } from '../clinical-notes/clinical-notes.format'
import {
  conditionLabels,
  describeTooth,
  healthySurfaces,
  surfaceConditionLabels,
  surfaceLabel,
  type ToothState,
} from './odontogram'
import { useSaveToothRecords } from './odontogram.queries'
import { ToothDrawing } from './ToothDrawing'

type ToothPanelProps = {
  patientId: number
  code: number
  // How it is now, when somebody has looked at it.
  record?: ToothRecord
  onClose: () => void
}

// To mark how a tooth is. A new one starts as healthy.
export function ToothPanel({
  patientId,
  code,
  record,
  onClose,
}: ToothPanelProps) {
  const [state, setState] = useState<ToothState>(
    record ?? { condition: 'NATURAL', surfaces: healthySurfaces },
  )
  const [notes, setNotes] = useState('')
  const { mutate: save, error, isPending } = useSaveToothRecords(patientId)
  const { condition } = state
  // The marks come back if the condition was chosen by mistake.
  const surfaces = condition === 'NATURAL' ? state.surfaces : healthySurfaces

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault()
    save([{ toothCode: code, condition, surfaces, notes }], {
      onSuccess: onClose,
    })
  }

  return (
    <SidePanel title={formatTooth(code)} onClose={onClose}>
      <div className="flex items-center gap-4">
        <ToothDrawing
          code={code}
          state={{ condition, surfaces }}
          className="size-28 shrink-0"
        />
        <p role="status">{describeTooth(code, { condition, surfaces })}</p>
      </div>
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        <Choices
          legend="Pieza"
          options={toothConditions}
          labels={conditionLabels}
          value={condition}
          onChange={(value) => setState({ ...state, condition: value })}
        />
        {condition === 'NATURAL' &&
          toothSurfaces.map((surface) => (
            <Choices
              key={surface}
              legend={`Cara ${surfaceLabel(surface, code).toLowerCase()}`}
              options={surfaceConditions}
              labels={surfaceConditionLabels}
              value={surfaces[surface]}
              onChange={(value) =>
                setState({
                  ...state,
                  surfaces: { ...surfaces, [surface]: value },
                })
              }
            />
          ))}
        <TextAreaField
          label="Observaciones"
          rows={2}
          value={notes}
          onChange={({ target }) => setNotes(target.value)}
        />
        <p className="text-sm text-muted">
          Se guarda con tu nombre y la hora de ahora. Lo que estaba antes no se
          borra: queda en el historial de la pieza.
        </p>
        <FormActions
          error={error?.message}
          isSubmitting={isPending}
          cancel={
            <button type="button" onClick={onClose} className={secondaryButton}>
              Cancelar
            </button>
          }
        />
      </form>
    </SidePanel>
  )
}

type ChoicesProps<T extends string> = {
  legend: string
  options: readonly T[]
  labels: Record<T, string>
  value: T
  onChange: (value: T) => void
}

// Radio buttons that look like buttons, to choose with one click.
function Choices<T extends string>({
  legend,
  options,
  labels,
  value,
  onChange,
}: ChoicesProps<T>) {
  return (
    <fieldset>
      <legend className="mb-1 font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option}
            className="cursor-pointer rounded-md border border-line px-3 py-1.5 outline-offset-2 outline-brand hover:bg-canvas has-checked:border-brand has-checked:bg-brand has-checked:text-white has-focus-visible:outline-2"
          >
            <input
              type="radio"
              name={legend}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {labels[option]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
