import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import type { Patient } from '@dental-clinic/shared'
import {
  primaryButton,
  secondaryButton,
  touchArea,
} from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatDate } from '../../lib/format-date'
import { formatDocument } from '../../lib/format-document'
import { AuditLink } from '../audit-logs/AuditLink'
import { useSession } from '../auth/auth.queries'
import { PatientDebt } from '../payments/PatientDebt'
import { TreatmentPlanList } from '../treatment-plans/TreatmentPlanList'
import { PatientAlert } from './PatientAlert'
import { formatAge, formatPhone, formatPlan } from './patients.format'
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

const formatBirthDate = (birthDate: string) => {
  const age = formatAge(birthDate, new Date())
  return age ? `${formatDate(birthDate)} (${age})` : formatDate(birthDate)
}

function PatientDetails({ patient }: { patient: Patient }) {
  const { birthDate, guardian, phone, email, address, memberNumber } = patient

  return (
    <dl className="grid gap-x-8 gap-y-5 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2">
      <Detail label="Documento">{formatDocument(patient)}</Detail>
      <Detail label="Fecha de nacimiento">
        {birthDate && formatBirthDate(birthDate)}
      </Detail>
      {guardian && <Detail label="Responsable">{guardian}</Detail>}
      <Detail label="Teléfono">
        <a
          href={`tel:${phone}`}
          className={`text-brand hover:underline ${touchArea}`}
        >
          {formatPhone(phone)}
        </a>
      </Detail>
      <Detail label="Email">
        {email && (
          <a
            href={`mailto:${email}`}
            className={`text-brand hover:underline ${touchArea}`}
          >
            {email}
          </a>
        )}
      </Detail>
      <Detail label="Dirección">{address}</Detail>
      <Detail label="Obra social">{formatPlan(patient)}</Detail>
      {memberNumber && (
        <Detail label="Número de afiliado">{memberNumber}</Detail>
      )}
    </dl>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="wrap-anywhere">
        {children || <span className="text-muted">Sin cargar</span>}
      </dd>
    </div>
  )
}
