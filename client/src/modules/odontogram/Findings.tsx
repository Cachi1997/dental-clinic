import type { Ref } from 'react'
import type { ToothRecord } from '@dental-clinic/shared'
import { formatTooth } from '../clinical-notes/clinical-notes.format'
import { describeTooth, isHealthy } from './odontogram'

// The same as the drawing, with words.
export function Findings({
  records,
  headingRef,
}: {
  records: ToothRecord[]
  headingRef?: Ref<HTMLHeadingElement>
}) {
  const findings = records.filter(
    (record) => !isHealthy(record) || record.notes !== null,
  )

  return (
    <section aria-labelledby="findings" className="mt-8">
      <h2
        id="findings"
        ref={headingRef}
        tabIndex={-1}
        className="mb-3 text-lg font-semibold"
      >
        Hallazgos
      </h2>
      {findings.length > 0 ? (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {findings.map((record) => (
            <li key={record.id} className="px-4 py-3 wrap-anywhere">
              <p className="font-medium">{formatTooth(record.toothCode)}</p>
              <p>{describeTooth(record.toothCode, record)}</p>
              {record.notes && (
                <p className="whitespace-pre-line text-muted">{record.notes}</p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">
          {records.length > 0
            ? 'Todo lo revisado está sano.'
            : 'Todavía no se revisó ninguna pieza.'}
        </p>
      )}
    </section>
  )
}
