import { useNavigate, useSearchParams } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { usePatient } from '../patients/patients.queries'
import { usePractitioners } from '../practitioners/practitioners.queries'
import { useProcedures } from '../procedures/procedures.queries'
import { TreatmentPlanForm } from './TreatmentPlanForm'
import { useCreateTreatmentPlan } from './treatment-plans.queries'

const LIST = '/presupuestos'

// The page of a patient opens it with them already chosen:
// /presupuestos/nuevo?paciente=1
export function NewTreatmentPlanPage() {
  const param = useSearchParams()[0].get('paciente')
  const navigate = useNavigate()
  const patient = usePatient(Number(param), { enabled: param !== null })
  const practitioners = usePractitioners()
  const procedures = useProcedures()
  const { mutateAsync: createTreatmentPlan } = useCreateTreatmentPlan()

  const back =
    param === null
      ? { to: LIST, label: 'Presupuestos' }
      : { to: `/pacientes/${param}`, label: 'Paciente' }
  const failed = [patient, practitioners, procedures].find(({ error }) => error)

  return (
    <>
      <PageHeader title="Nuevo presupuesto" back={back} />
      {practitioners.data &&
      procedures.data &&
      (param === null || patient.data) ? (
        <TreatmentPlanForm
          patient={patient.data}
          practitioners={practitioners.data.filter(({ isActive }) => isActive)}
          procedures={procedures.data.filter(({ isActive }) => isActive)}
          cancelTo={back.to}
          onSave={async (draft) => {
            const { id } = await createTreatmentPlan(draft)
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
