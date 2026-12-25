import { Link, useParams } from 'react-router'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { AuditLink } from '../audit-logs/AuditLink'
import { useSession } from '../auth/auth.queries'
import { PatientDebt } from '../payments/PatientDebt'
import { TreatmentPlanList } from '../treatment-plans/TreatmentPlanList'
import { PatientAlert } from './PatientAlert'
import { PatientDetails } from './PatientDetails'
import { usePatient } from './patients.queries'

const back = { to: '/pacientes', label: 'Pacientes' }

export function PatientPage() {
  const id = Number(useParams().patientId)
  const { data: patient, error, isFetching, refetch } = usePatient(id)
  const { data: session } = useSession()

  if (!patient) {
    return (
      <>
        <PageHeader title="Paciente" back={back} />
        {error ? (
          <QueryError
            error={error}
            isRetrying={isFetching}
            onRetry={() => void refetch()}
          />
        ) : (
          <Loading>Cargando paciente…</Loading>
        )}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={`${patient.lastName}, ${patient.firstName}`}
        back={back}
        actions={
          <div className="flex flex-wrap gap-3">
            {session?.user?.role === 'PRACTITIONER' && (
              <>
                <Link to="odontograma" className={primaryButton}>
                  Odontograma
                </Link>
                <Link to="historia" className={primaryButton}>
                  Historia clínica
                </Link>
                <Link to="archivos" className={primaryButton}>
                  Archivos
                </Link>
              </>
            )}
            <Link to="editar" className={secondaryButton}>
              Editar
            </Link>
            <AuditLink table="patients" recordId={patient.id} />
          </div>
        }
      />
      <PatientAlert patient={patient} />
      <PatientDetails patient={patient} />
      <section aria-labelledby="treatment-plans" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="treatment-plans" className="text-lg font-semibold">
            Presupuestos
          </h2>
          <div className="flex flex-wrap gap-3">
            <Link
              to={`/presupuestos/consulta?paciente=${id}`}
              className={secondaryButton}
            >
              Cobrar una consulta
            </Link>
            <Link
              to={`/presupuestos/nuevo?paciente=${id}`}
              className={secondaryButton}
            >
              Nuevo presupuesto
            </Link>
          </div>
        </div>
        <PatientDebt patientId={id} />
        <TreatmentPlanList
          patientId={id}
          emptyText="Todavía no tiene presupuestos."
        />
      </section>
    </>
  )
}
