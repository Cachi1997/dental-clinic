import { useNavigate, useParams } from 'react-router'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { useProcedures } from '../procedures/procedures.queries'
import { CoverageForm } from './CoverageForm'
import {
  useCoverages,
  useInsurer,
  usePlan,
  useSaveCoverages,
} from './insurers.queries'

export function CoveragesPage() {
  const params = useParams()
  const insurerId = Number(params.insurerId)
  const planId = Number(params.planId)
  const navigate = useNavigate()
  const insurer = useInsurer(insurerId)
  const plan = usePlan(insurerId, planId)
  const procedures = useProcedures()
  const coverages = useCoverages(insurerId, planId)
  const { mutateAsync: saveCoverages } = useSaveCoverages(insurerId, planId)
  const detail = `/obras-sociales/${insurerId}`

  const failed = [plan, insurer, procedures, coverages].find(
    ({ error }) => error,
  )
  const getProcedures = () => {
    // The form copies the data once, when it appears, so it waits for the
    // current version instead of starting from a cached one.
    if (!coverages.isFetchedAfterMount || !procedures.isFetchedAfterMount) {
      return null
    }
    const covered = coverages.data?.map(({ procedure }) => procedure.id)
    // An inactive one is still here if it is covered. Otherwise saving would
    // remove its coverage without showing it.
    return procedures.data?.filter(
      ({ id, isActive }) => isActive || covered?.includes(id),
    )
  }
  const shown = getProcedures()

  return (
    <>
      <PageHeader
        title={
          plan.data ? `Coberturas del plan ${plan.data.code}` : 'Coberturas'
        }
        back={{ to: detail, label: insurer.data?.name ?? 'Volver' }}
      />
      {insurer.data && plan.data && coverages.data && shown ? (
        <>
          {!insurer.data.hasAgreement && (
            <p className="mb-5 rounded-md bg-warning-soft px-4 py-3 text-warning">
              {insurer.data.name} no tiene convenio, así que sus pacientes pagan
              como particulares. Las coberturas se van a usar cuando lo tenga.
            </p>
          )}
          {shown.length > 0 ? (
            <CoverageForm
              procedures={shown}
              coverages={coverages.data}
              cancelTo={detail}
              onSave={async (draft) => {
                await saveCoverages(draft)
                await navigate(detail, { replace: true })
              }}
            />
          ) : (
            <p className="text-muted">
              Cuando cargues prestaciones en el catálogo, vas a poder indicar
              acá cuánto cubre el plan.
            </p>
          )}
        </>
      ) : failed?.error ? (
        <QueryError
          error={failed.error}
          isRetrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Loading>Cargando coberturas…</Loading>
      )}
    </>
  )
}
