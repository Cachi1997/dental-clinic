import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import {
  addMonths,
  appointmentStatuses,
  monthSchema,
  today,
  type MonthlyReport,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { Badge } from '../../components/Badge'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatPrice } from '../../lib/price'
import { statusLabels, statusTones } from '../appointments/appointments.format'
import { methodLabels } from '../payments/payments.format'
import { Figure } from './Figure'
import {
  formatAbsences,
  formatCount,
  formatMonth,
  totalAppointments,
} from './reports.format'
import { useMonthlyReport } from './reports.queries'
import { ReportTable } from './ReportTable'

const PARAM = 'mes'

const monthUrl = (month: string) => `?${PARAM}=${month}`

export function ReportsPage() {
  const [params] = useSearchParams()
  const thisMonth = today().slice(0, 7)
  const month = monthSchema.safeParse(params.get(PARAM)).data ?? thisMonth
  const { data, error, isPlaceholderData, isFetching, refetch } =
    useMonthlyReport(month)

  return (
    <>
      <PageHeader
        title="Informes"
        actions={
          <div className="flex flex-wrap gap-3">
            <Link to="deudas" className={secondaryButton}>
              Deudas de pacientes
            </Link>
            <Link to="exportar" className={secondaryButton}>
              Exportar a Excel
            </Link>
          </div>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link
          to={monthUrl(addMonths(month, -1))}
          aria-label="Mes anterior"
          className={secondaryButton}
        >
          <ChevronLeft className="my-0.5 size-5" />
        </Link>
        <Link to="/informes" className={secondaryButton}>
          Este mes
        </Link>
        <Link
          to={monthUrl(addMonths(month, 1))}
          aria-label="Mes siguiente"
          className={secondaryButton}
        >
          <ChevronRight className="my-0.5 size-5" />
        </Link>
        <h2
          role="status"
          className="text-lg font-semibold first-letter:uppercase"
        >
          {formatMonth(month)}
        </h2>
      </div>
      {data ? (
        <div className={isPlaceholderData ? 'opacity-60' : undefined}>
          <Report report={data} />
        </div>
      ) : error ? (
        <QueryError
          error={error}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      ) : (
        <Loading>Cargando el informe…</Loading>
      )}
    </>
  )
}

function Report({ report }: { report: MonthlyReport }) {
  const {
    performed,
    collected,
    collectedFromInsurers,
    appointments,
    procedures,
  } = report
  const absences = formatAbsences(appointments)

  return (
    <>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Figure label="Realizado" value={formatPrice(performed.price)}>
          {formatCount(performed.count, 'prestación', 'prestaciones')}
          {performed.covered > 0 &&
            `. De eso, las obras sociales cubren ${formatPrice(performed.covered)}`}
        </Figure>
        <Figure
          label="Cobrado a pacientes"
          value={formatPrice(collected.total)}
        >
          Todos los pagos del mes, también los de trabajos de otros meses
        </Figure>
        <Figure
          label="Cobrado a obras sociales"
          value={formatPrice(collectedFromInsurers.total)}
        >
          {collectedFromInsurers.count > 0
            ? `${formatCount(collectedFromInsurers.count, 'pago', 'pagos')}, también de trabajos de otros meses`
            : 'No hubo pagos este mes'}
        </Figure>
        <Figure label="Turnos" value={totalAppointments(appointments)}>
          {formatCount(appointments.ATTENDED, 'asistió', 'asistieron')}
        </Figure>
        <Figure label="Ausencias" value={appointments.NO_SHOW}>
          {absences
            ? `El ${absences} de los que tenían que venir`
            : 'No hay asistencias ni ausencias anotadas'}
        </Figure>
      </dl>

      <Section title="Prestaciones más realizadas">
        {procedures.length > 0 ? (
          <ReportTable
            caption="Prestaciones más realizadas"
            headers={['Prestación', 'Cantidad', 'Importe']}
            rows={procedures.map(({ id, name, count, price }) => ({
              key: id,
              cells: [name, count, formatPrice(price)],
            }))}
          />
        ) : (
          <p className="text-muted">No se realizó ninguna este mes.</p>
        )}
      </Section>

      <Section title="Cobros a pacientes por medio de pago">
        {collected.byMethod.length > 0 ? (
          <ReportTable
            caption="Cobros a pacientes por medio de pago"
            headers={['Medio de pago', 'Pagos', 'Total']}
            rows={collected.byMethod.map(({ method, count, total }) => ({
              key: method,
              cells: [methodLabels[method], count, formatPrice(total)],
            }))}
          />
        ) : (
          <p className="text-muted">No hubo pagos este mes.</p>
        )}
      </Section>

      <Section title="Turnos por estado">
        <ReportTable
          caption="Turnos por estado"
          headers={['Estado', 'Cantidad']}
          rows={appointmentStatuses.map((status) => ({
            key: status,
            cells: [
              <Badge key={status} tone={statusTones[status]}>
                {statusLabels[status]}
              </Badge>,
              appointments[status],
            ],
          }))}
        />
      </Section>
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h3 className="mb-3 text-lg font-semibold">{title}</h3>
      {children}
    </section>
  )
}
