import type { ToothRecord } from '@dental-clinic/shared'
import { formatTooth } from '../clinical-notes/clinical-notes.format'
import { describeTooth, quadrantsOf, type DentitionView } from './odontogram'
import { ToothDrawing } from './ToothDrawing'

type ToothChartProps = {
  view: DentitionView
  // How each tooth is, by its code.
  records: Map<number, ToothRecord>
  // Without it, it is only a drawing.
  onSelect?: (code: number) => void
}

const toothStyle = 'block p-0.5 text-center text-sm tabular-nums'

const labelOf = (code: number, records: ToothChartProps['records']) =>
  `${formatTooth(code)}. ${describeTooth(code, records.get(code))}`

// The mouth. On small screens, each quadrant goes under the one before.
export function ToothChart({ view, records, onSelect }: ToothChartProps) {
  return (
    <div className="grid gap-x-3 gap-y-5 rounded-lg border border-line bg-surface p-3 sm:p-5 pointer-coarse:gap-x-2 pointer-coarse:p-2 md:grid-cols-2 print:grid-cols-2 print:p-2">
      {quadrantsOf(view).map(({ label, codes }) => (
        <section key={codes[0]} aria-label={label} className="group">
          <h2 className="mb-1 text-sm text-muted md:group-odd:text-right print:group-odd:text-right">
            {label}
          </h2>
          <ul className="flex md:group-odd:justify-end print:group-odd:justify-end">
            {codes.map((code) => (
              <li key={code} className="w-1/8 max-w-13 pointer-coarse:max-w-17">
                {onSelect ? (
                  <button
                    type="button"
                    aria-label={labelOf(code, records)}
                    onClick={() => onSelect(code)}
                    className={`${toothStyle} w-full cursor-pointer rounded-md hover:bg-brand-soft`}
                  >
                    <ToothDrawing code={code} state={records.get(code)} />
                    {code}
                  </button>
                ) : (
                  <div
                    role="img"
                    aria-label={labelOf(code, records)}
                    className={toothStyle}
                  >
                    <ToothDrawing code={code} state={records.get(code)} />
                    {code}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
