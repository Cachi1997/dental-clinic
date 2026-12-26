import { Link } from 'react-router'
import type { Patient } from '@dental-clinic/shared'
import { Avatar } from '../../components/Avatar'
import { touchArea } from '../../components/button-styles'
import { formatDocument } from '../../lib/format-document'
import { formatPhone, formatPlan } from './patients.format'

const headers = ['Paciente', 'Documento', 'Teléfono', 'Obra social']

// A table from md up; on small screens each row becomes a block.
export function PatientList({ patients }: { patients: Patient[] }) {
  return (
    <table className="block w-full overflow-hidden rounded-lg border border-line bg-surface text-left md:table md:border-separate md:border-spacing-0">
      <thead className="sr-only md:not-sr-only md:table-header-group">
        <tr>
          {headers.map((header) => (
            <th
              key={header}
              scope="col"
              className="border-b border-line bg-brand-soft px-4 py-3 text-sm font-medium text-brand-dark"
            >
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="block md:table-row-group">
        {patients.map((patient) => (
          <tr
            key={patient.id}
            className="block border-b border-line px-4 py-3 last:border-b-0 md:table-row md:[&:not(:last-child)>*]:border-b md:[&>*]:border-line md:[&>*]:px-4 md:[&>*]:py-3"
          >
            <th
              scope="row"
              className="block font-medium wrap-anywhere md:table-cell"
            >
              <span className="flex items-center gap-3">
                <Avatar person={patient} />
                <Link
                  to={`/pacientes/${patient.id}`}
                  className={`text-brand hover:underline ${touchArea}`}
                >
                  {patient.lastName}, {patient.firstName}
                </Link>
              </span>
            </th>
            <td className="block text-muted tabular-nums md:table-cell md:whitespace-nowrap">
              {formatDocument(patient)}
            </td>
            <td className="block tabular-nums md:table-cell md:whitespace-nowrap">
              <a
                href={`tel:${patient.phone}`}
                className={`text-brand hover:underline ${touchArea}`}
              >
                {formatPhone(patient.phone)}
              </a>
            </td>
            <td className="block text-muted wrap-anywhere md:table-cell">
              {formatPlan(patient)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
