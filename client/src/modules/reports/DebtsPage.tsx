import { Link } from 'react-router'
import type { PatientDebt } from '@dental-clinic/shared'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatPrice } from '../../lib/price'
import { formatPhone } from '../patients/patients.format'
import { Figure } from './Figure'
import { formatCount } from './reports.format'
import { useDebts } from './reports.queries'
import { ReportTable } from './ReportTable'

const sum = (values: number[]) =>
  values.reduce((total, value) => total + value, 0)

export function DebtsPage() {
  const { data, error, isFetching, refetch } = useDebts()

  return (
    <>
      <PageHeader
        title="Deudas de pacientes"
        back={{ to: '/informes', label: 'Informes' }}
      />
      {data ? (
        <Debts debts={data} />
      ) : error ? (
        <QueryError
          error={error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      ) : (
        <Loading>Cargando las deudas…</Loading>
      )}
    </>
  )
}

function Debts({ debts }: { debts: PatientDebt[] }) {
  if (debts.length === 0) {
    return <p className="text-muted">Hoy nadie debe nada.</p>
  }

  return (
    <>
      <dl className="mb-6 grid gap-4 sm:grid-cols-2">
        <Figure
          label="De trabajos ya hechos"
          value={formatPrice(sum(debts.map(({ performed }) => performed)))}
        >
          Lo que ya corresponde cobrar
        </Figure>
        <Figure
          label="En total"
          value={formatPrice(sum(debts.map(({ total }) => total)))}
        >
          {formatCount(debts.length, 'paciente', 'pacientes')}. Incluye lo que
          falta hacer de los presupuestos aprobados
        </Figure>
      </dl>
      <ReportTable
        caption="Deuda de cada paciente"
        headers={['Paciente', 'De trabajos hechos', 'En total']}
        rows={debts.map(({ patient, performed, total }) => ({
          key: patient.id,
          cells: [
            <>
              <Link
                to={`/pacientes/${patient.id}`}
                className="block font-medium text-brand hover:underline pointer-coarse:py-3"
              >
                {patient.lastName}, {patient.firstName}
              </Link>
              <a
                href={`tel:${patient.phone}`}
                className="whitespace-nowrap text-brand tabular-nums hover:underline pointer-coarse:inline-block pointer-coarse:py-3"
              >
                {formatPhone(patient.phone)}
              </a>
            </>,
            formatPrice(performed),
            formatPrice(total),
          ],
        }))}
      />
    </>
  )
}
