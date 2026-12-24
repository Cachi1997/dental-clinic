import { Link } from 'react-router'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { TreatmentPlanList } from './TreatmentPlanList'

export function TreatmentPlansPage() {
  return (
    <>
      <PageHeader
        title="Presupuestos"
        actions={
          <div className="flex flex-wrap gap-3">
            <Link to="consulta" className={secondaryButton}>
              Cobrar una consulta
            </Link>
            <Link to="nuevo" className={primaryButton}>
              Nuevo presupuesto
            </Link>
          </div>
        }
      />
      <TreatmentPlanList emptyText="Todavía no hay presupuestos." />
    </>
  )
}
