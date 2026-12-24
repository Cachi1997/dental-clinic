import { useState } from 'react'
import { secondaryButton } from '../../components/button-styles'
import { TextField } from '../../components/fields'
import { parsePrice } from '../../lib/price'
import { isValidRow, messages } from './coverage-form'

type BulkPercentageProps = {
  onApply: (percentage: number) => void
}

// Fills every row of the form with the same percentage. It does not save: the
// exceptions can be corrected first.
export function BulkPercentage({ onApply }: BulkPercentageProps) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string>()
  const [applied, setApplied] = useState<number>()

  const apply = () => {
    const value = parsePrice(text)
    const isValid = isValidRow({ procedureId: 1, kind: 'percentage', value })
    setError(isValid ? undefined : messages.percentage)
    setApplied(isValid ? value : undefined)
    if (isValid) onApply(value)
  }

  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="w-full sm:w-72">
          <TextField
            label="Mismo porcentaje para todas"
            required
            inputMode="decimal"
            placeholder="Por ejemplo: 40"
            error={error}
            value={text}
            onChange={({ target }) => {
              setText(target.value)
              setError(undefined)
              setApplied(undefined)
            }}
            onKeyDown={(event) => {
              // Enter would save the whole form without applying this.
              if (event.key !== 'Enter') return
              event.preventDefault()
              apply()
            }}
          />
        </div>
        <button
          type="button"
          onClick={apply}
          // At the height of the field, under its label.
          className={`${secondaryButton} sm:mt-7`}
        >
          Aplicar a todas
        </button>
      </div>
      {/* Always there, so screen readers announce the text when it appears. */}
      <p role="status" className="mt-2 text-sm text-muted">
        {applied === undefined
          ? 'Reemplaza lo que haya en cada prestación. Después podés cambiar las que sean distintas.'
          : `Quedaron todas en ${String(applied).replace('.', ',')} %. Revisalas y tocá Guardar.`}
      </p>
    </div>
  )
}
