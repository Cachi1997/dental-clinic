import { useNavigate, useSearchParams } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { usePatient } from '../patients/patients.queries'
import { usePractitioners } from '../practitioners/practitioners.queries'
import { useProcedures } from '../procedures/procedures.queries'
import { useChargeSingleVisit } from './payments.queries'
import { SingleVisitForm } from './SingleVisitForm'

const LIST = '/presupuestos'

// The page of a patient opens it with them already chosen:
// /presupuestos/consulta?paciente=1
export function SingleVisitPage() {
  const param = useSearchParams()[0].get('paciente')
  const navigate = useNavigate()
  const patient = usePatient(Number(param), { enabled: param !== null })
  const practitioners = usePractitioners()
  const procedures = useProcedures()
  const { mutateAsync: chargeSingleVisit } = useChargeSingleVisit()

  const back =
    param === null
      ? { to: LIST, label: 'Presupuestos' }
      : { to: `/pacientes/${param}`, label: 'Paciente' }
  const failed = [patient, practitioners, procedures].find(({ error }) => error)

  return (
    <>
      <PageHeader title="Cobrar una consulta" back={back} />
      <p className="mb-5 max-w-xl text-muted">
        Para una prestación que se hizo hoy y se paga completa en el momento. Se
        guarda como un presupuesto finalizado, con su pago.
      </p>
      {practitioners.data &&
      procedures.data &&
      (param === null || patient.data) ? (
        <SingleVisitForm
          patient={patient.data}
          practitioners={practitioners.data.filter(({ isActive }) => isActive)}
          procedures={procedures.data.filter(({ isActive }) => isActive)}
          cancelTo={back.to}
          onSave={async (visit) => {
            const { id } = await chargeSingleVisit(visit)
            await navigate(`${LIST}/${id}`, { replace: true })
          }}
        />
      ) : failed?.error ? (
        <QueryError
          error={failed.error}
          isRetrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Loading>Cargando…</Loading>
      )}
    </>
  )
}
