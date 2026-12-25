import {
  clinicDate,
  clinicTime,
  teeth,
  type ClinicalNoteVersion,
  type TreatmentPlan,
} from '@dental-clinic/shared'
import { formatDate } from '../../lib/format-date'

// '24/12/2026 a las 10:30'
export const formatMoment = (moment: string) =>
  `${formatDate(clinicDate(moment))} a las ${clinicTime(moment)}`

export const nameOf = ({
  practitioner,
}: Pick<ClinicalNoteVersion, 'practitioner'>) =>
  `${practitioner.firstName} ${practitioner.lastName}`

// '26 · Primer molar superior izquierdo'
export const formatTooth = (code: number) => {
  const tooth = teeth.find((item) => item.code === code)
  return tooth ? `${code} · ${tooth.name}` : String(code)
}

// The procedures that can be marked as done with a note: the ones that are left
// in the approved plans. When correcting, also the one that the note has.
export const itemOptions = (
  plans: TreatmentPlan[],
  current: ClinicalNoteVersion['treatmentPlanItem'] = null,
) =>
  plans.flatMap((plan) =>
    plan.items
      .filter(
        ({ id, performedOn }) =>
          id === current?.id ||
          (plan.status === 'APPROVED' && performedOn === null),
      )
      .map(({ id, procedure }) => ({
        id,
        label: `${procedure.name} (presupuesto N.º ${plan.id})`,
      })),
  )
