import type { ToothRecord } from '@dental-clinic/shared'
import { formatTooth } from '../clinical-notes/clinical-notes.format'
import { describeTooth, quadrantsOf, type DentitionView } from './odontogram'
import { ToothDrawing } from './ToothDrawing'

type ToothChartProps = {
  view: DentitionView
  // How each tooth is, by its code.
  records: Map<number, ToothRecord>
  onSelect: (code: number) => void
}

// The mouth. On small screens, each quadrant goes under the one before.
export function ToothChart({ view, records, onSelect }: ToothChartProps) {
  return (
    <div className="grid gap-x-3 gap-y-5 rounded-lg border border-line bg-surface p-3 sm:p-5 pointer-coarse:gap-x-2 pointer-coarse:p-2 md:grid-cols-2">
      {quadrantsOf(view).map(({ label, codes }) => (
        <section key={codes[0]} aria-label={label} className="group">
          <h2 className="mb-1 text-sm text-muted md:group-odd:text-right">
            {label}
          </h2>
          <ul className="flex md:group-odd:justify-end">
            {codes.map((code) => (
              <li key={code} className="w-1/8 max-w-13 pointer-coarse:max-w-17">
                <button
                  type="button"
                  aria-label={`${formatTooth(code)}. ${describeTooth(code, records.get(code))}`}
                  onClick={() => onSelect(code)}
                  className="block w-full cursor-pointer rounded-md p-0.5 text-center text-sm tabular-nums hover:bg-brand-soft"
                >
                  <ToothDrawing code={code} state={records.get(code)} />
                  {code}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
