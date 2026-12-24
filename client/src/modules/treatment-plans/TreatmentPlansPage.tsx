import { Link } from 'react-router'
import { primaryButton } from '../../components/button-styles'
import { PageHeader } from '../../components/PageHeader'
import { TreatmentPlanList } from './TreatmentPlanList'

export function TreatmentPlansPage() {
  return (
    <>
      <PageHeader
        title="Presupuestos"
        actions={
          <Link to="nuevo" className={primaryButton}>
            Nuevo presupuesto
          </Link>
        }
      />
      <TreatmentPlanList emptyText="Todavía no hay presupuestos." />
    </>
  )
}
