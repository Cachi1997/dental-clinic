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
import {
  formatMoment,
  formatTooth,
} from '../clinical-notes/clinical-notes.format'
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
  // The ones of this tooth, from the last one.
  history: ToothRecord[]
  // When looking at how it was on another day, nothing can be marked.
  isReadOnly: boolean
  onClose: () => void
}

// To mark how a tooth is, and to see how it was.
export function ToothPanel({
  patientId,
  code,
  history,
  isReadOnly,
  onClose,
}: ToothPanelProps) {
  return (
    <SidePanel title={formatTooth(code)} onClose={onClose}>
      {!isReadOnly && (
        <ToothForm
          patientId={patientId}
          code={code}
          record={history[0]}
          onClose={onClose}
        />
      )}
      <section
        aria-labelledby="tooth-history"
        className={isReadOnly ? undefined : 'border-t border-line pt-5'}
      >
        <h3 id="tooth-history" className="mb-3 font-medium">
          Historial de la pieza
        </h3>
        {history.length > 0 ? (
          <ol className="space-y-4">
            {history.map((record) => (
              <li key={record.id} className="flex gap-3">
                <ToothDrawing
                  code={code}
                  state={record}
                  className="size-10 shrink-0"
                />
                <div className="min-w-0 wrap-anywhere">
                  <p>{describeTooth(code, record)}</p>
                  {record.notes && (
                    <p className="whitespace-pre-line">{record.notes}</p>
                  )}
                  <p className="text-sm text-muted">
                    {formatMoment(record.recordedAt)} ·{' '}
                    {record.practitioner.firstName}{' '}
                    {record.practitioner.lastName}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted">Sin revisar.</p>
        )}
      </section>
    </SidePanel>
  )
}

type ToothFormProps = {
  patientId: number
  code: number
  // How it is now. Without it, nobody has looked at the tooth and it starts as
  // healthy.
  record?: ToothRecord
  onClose: () => void
}

function ToothForm({ patientId, code, record, onClose }: ToothFormProps) {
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
    <>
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
          borra: queda en el historial.
        </p>
        {/* With big buttons the form is long: this keeps saving at hand. */}
        <div className="space-y-3 bg-surface pointer-coarse:sticky pointer-coarse:bottom-0 pointer-coarse:border-t pointer-coarse:border-line pointer-coarse:py-3">
          <FormActions
            error={error?.message}
            isSubmitting={isPending}
            cancel={
              <button
                type="button"
                onClick={onClose}
                className={secondaryButton}
              >
                Cancelar
              </button>
            }
          />
        </div>
      </form>
    </>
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
            className="cursor-pointer rounded-md border border-line px-3 py-1.5 pointer-coarse:px-4 pointer-coarse:py-3 outline-offset-2 outline-brand hover:bg-canvas has-checked:border-brand has-checked:bg-brand has-checked:text-white has-focus-visible:outline-2"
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
