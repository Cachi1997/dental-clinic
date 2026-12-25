import type { ReactNode } from 'react'

type ReportTableProps = {
  // Read aloud: the title of the section says it for the others.
  caption: string
  // The first one is on the left, and the others are numbers.
  headers: string[]
  rows: { key: string | number; cells: ReactNode[] }[]
}

export function ReportTable({ caption, headers, rows }: ReportTableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="w-full">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-sm text-muted">
            {headers.map((header) => (
              <th
                key={header}
                scope="col"
                className="px-2 py-3 sm:px-4 text-right font-medium first:text-left"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(({ key, cells: [title, ...values] }) => (
            <tr key={key}>
              <th
                scope="row"
                className="px-2 py-3 sm:px-4 text-left font-normal wrap-anywhere"
              >
                {title}
              </th>
              {values.map((value, index) => (
                <td
                  key={headers[index + 1]}
                  className="px-2 py-3 sm:px-4 text-right whitespace-nowrap tabular-nums"
                >
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
