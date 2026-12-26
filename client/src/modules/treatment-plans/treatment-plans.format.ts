import {
  patientShare,
  reviseItems,
  type CoverageValues,
  type PatientCoverages,
  type Procedure,
  type ProcedureQuantity,
  type TreatmentPlanItem,
  type TreatmentPlanStatus,
} from '@dental-clinic/shared'
import type { BadgeTone } from '../../components/Badge'
import { formatPrice } from '../../lib/price'

export const statusLabels: Record<TreatmentPlanStatus, string> = {
  PENDING: 'Pendiente',
  APPROVED: 'Aprobado',
  REJECTED: 'Rechazado',
  COMPLETED: 'Finalizado',
  VOIDED: 'Anulado',
}

export const statusTones: Record<TreatmentPlanStatus, BadgeTone> = {
  PENDING: 'warning',
  APPROVED: 'info',
  REJECTED: 'danger',
  COMPLETED: 'success',
  VOIDED: 'neutral',
}

export type PlanLine = CoverageValues & {
  key: number | string
  name: string
  unitPrice: number
  // When it was done, for a plan that exists.
  performedOn?: string | null
}

// What the insurance covers, as '$ 49.500 (30 %)'.
export const formatCovered = (line: PlanLine) => {
  const covered = formatPrice(
    line.unitPrice - patientShare(line.unitPrice, line),
  )
  return line.coveragePercentage === null
    ? covered
    : `${covered} (${String(line.coveragePercentage).replace('.', ',')}\u00a0%)`
}

export const toPlanLine = (item: TreatmentPlanItem): PlanLine => ({
  ...item,
  key: item.id,
  name: item.procedure.name,
})

// The items as the form shows them: a row for each procedure.
export const toQuantities = (
  items: TreatmentPlanItem[],
): ProcedureQuantity[] => {
  const quantities = new Map<number, number>()
  for (const { procedure } of items) {
    quantities.set(procedure.id, (quantities.get(procedure.id) ?? 0) + 1)
  }
  return [...quantities].map(([procedureId, quantity]) => ({
    procedureId,
    quantity,
  }))
}

// How the plan is going to be with the current prices and coverages, before
// saving it: a line for each unit, as the API does. When correcting a plan, the
// items that stay go first, as they were.
export const previewLines = (
  chosen: ProcedureQuantity[],
  procedures: Procedure[],
  coverages: PatientCoverages['coverages'],
  items: TreatmentPlanItem[] = [],
): PlanLine[] => {
  const { kept, added } = reviseItems(items, chosen)
  const newLines = added.flatMap(({ procedureId, quantity }) => {
    const procedure = procedures.find(({ id }) => id === procedureId)
    // The row is still empty.
    if (!procedure) return []

    const coverage = coverages.find((item) => item.procedure.id === procedureId)
    return Array.from({ length: quantity }, (_, index) => ({
      key: `${procedureId}-${index}`,
      name: procedure.name,
      unitPrice: procedure.price,
      coveragePercentage: coverage?.coveragePercentage ?? null,
      coverageAmount: coverage?.coverageAmount ?? null,
    }))
  })
  return [...kept.map(toPlanLine), ...newLines]
}

// Why the prices are what they are.
export const describeCoverage = ({ insurancePlan }: PatientCoverages) => {
  if (!insurancePlan) return 'No tiene obra social: paga como particular.'
  const { code, insurer } = insurancePlan
  return insurer.hasAgreement
    ? `Con la cobertura de ${insurer.name}, plan ${code}.`
    : `${insurer.name} no tiene convenio: paga como particular.`
}
