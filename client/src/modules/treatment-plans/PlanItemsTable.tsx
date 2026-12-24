import { patientShare, planTotals } from '@dental-clinic/shared'
import { formatPrice } from '../../lib/price'
import type { PlanLine } from './treatment-plans.format'

const cell = 'px-3 py-2 text-right sm:px-4'
const nameCell =
  'col-span-3 px-3 pt-2 text-left font-normal wrap-anywhere sm:px-4 sm:pb-2'
const row = 'grid grid-cols-3 break-inside-avoid sm:table-row'

const formatCovered = (line: PlanLine) => {
  const covered = formatPrice(
    line.unitPrice - patientShare(line.unitPrice, line),
  )
  return line.coveragePercentage === null
    ? covered
    : `${covered} (${String(line.coveragePercentage).replace('.', ',')}\u00a0%)`
}

// Each procedure with what the insurance covers and what the patient pays, and
// the totals. On small screens the name goes above its amounts. Browsers stop
// treating a table as such when its display changes, so the roles say it. On
// paper a footer is repeated on every page, so the totals are a usual row.
export function PlanItemsTable({ lines }: { lines: PlanLine[] }) {
  const totals = planTotals(lines)

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <table
        role="table"
        className="block w-full text-sm sm:table sm:text-base"
      >
        <thead
          role="rowgroup"
          className="block sm:table-header-group border-b border-line text-sm text-muted"
        >
          <tr role="row" className={row}>
            <th role="columnheader" scope="col" className={nameCell}>
              Prestación
            </th>
            <th
              role="columnheader"
              scope="col"
              className={`${cell} font-normal`}
            >
              Precio
            </th>
            <th
              role="columnheader"
              scope="col"
              className={`${cell} font-normal`}
            >
              Cubre
            </th>
            <th
              role="columnheader"
              scope="col"
              className={`${cell} font-normal`}
            >
              Paga el paciente
            </th>
          </tr>
        </thead>
        <tbody
          role="rowgroup"
          className="block sm:table-row-group divide-y divide-line"
        >
          {lines.map((line) => (
            <tr role="row" key={line.key} className={row}>
              <th role="rowheader" scope="row" className={nameCell}>
                {line.name}
              </th>
              <td role="cell" className={cell}>
                {formatPrice(line.unitPrice)}
              </td>
              <td role="cell" className={cell}>
                {formatCovered(line)}
              </td>
              <td role="cell" className={cell}>
                {formatPrice(patientShare(line.unitPrice, line))}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot
          role="rowgroup"
          className="block sm:table-footer-group print:table-row-group border-t border-line font-semibold"
        >
          <tr role="row" className={row}>
            <th
              role="rowheader"
              scope="row"
              className={`${nameCell} font-semibold`}
            >
              Total
            </th>
            <td role="cell" className={cell}>
              {formatPrice(totals.price)}
            </td>
            <td role="cell" className={cell}>
              {formatPrice(totals.covered)}
            </td>
            <td role="cell" className={cell}>
              {formatPrice(totals.patient)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
