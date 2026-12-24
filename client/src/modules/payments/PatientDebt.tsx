import { totalDebt } from '@dental-clinic/shared'
import { formatPrice } from '../../lib/price'
import { useTreatmentPlans } from '../treatment-plans/treatment-plans.queries'

// What the patient owes for all their treatment plans. The list of plans, next
// to it, already says when they are loading or when they fail.
export function PatientDebt({ patientId }: { patientId: number }) {
  const { data: plans } = useTreatmentPlans(patientId)
  if (!plans || plans.length === 0) return null

  const debt = totalDebt(plans)
  return (
    <p className="mb-3">
      {debt > 0 ? (
        <>
          Le falta pagar{' '}
          <strong className="font-semibold">{formatPrice(debt)}</strong> en
          total.
        </>
      ) : (
        'No debe nada.'
      )}
    </p>
  )
}
