import { useNavigate, useParams } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { usePractitioners } from '../practitioners/practitioners.queries'
import { useProcedures } from '../procedures/procedures.queries'
import { TreatmentPlanForm } from './TreatmentPlanForm'
import {
  useReviseTreatmentPlan,
  useTreatmentPlan,
} from './treatment-plans.queries'

export function EditTreatmentPlanPage() {
  const id = Number(useParams().treatmentPlanId)
  const navigate = useNavigate()
  const plan = useTreatmentPlan(id)
  const practitioners = usePractitioners()
  const procedures = useProcedures()
  const { mutateAsync: reviseTreatmentPlan } = useReviseTreatmentPlan(id)

  const { data } = plan
  const detail = `/presupuestos/${id}`
  const failed = [plan, practitioners, procedures].find(({ error }) => error)

  return (
    <>
      <PageHeader
        title="Corregir presupuesto"
        back={{ to: detail, label: `Presupuesto N.º ${id}` }}
      />
      {/* The form copies the data once, when it appears, so it waits for the
          current version instead of starting from a cached one. */}
      {data &&
      plan.isFetchedAfterMount &&
      practitioners.data &&
      procedures.data ? (
        data.status === 'PENDING' ? (
          <TreatmentPlanForm
            plan={data}
            // The plan keeps its practitioner and its procedures after they are
            // deactivated.
            practitioners={practitioners.data.filter(
              (item) => item.isActive || item.id === data.practitioner.id,
            )}
            procedures={procedures.data.filter(
              (item) =>
                item.isActive ||
                data.items.some(({ procedure }) => procedure.id === item.id),
            )}
            cancelTo={detail}
            onSave={async ({ practitionerId, procedures }) => {
              await reviseTreatmentPlan({ practitionerId, procedures })
              await navigate(detail, { replace: true })
            }}
          />
        ) : (
          <p>
            Solo se puede corregir un presupuesto pendiente. Si el paciente
            todavía no respondió, volvelo a pendiente desde su página.
          </p>
        )
      ) : failed?.error ? (
        <QueryError
          error={failed.error}
          isRetrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Loading>Cargando presupuesto…</Loading>
      )}
    </>
  )
}
