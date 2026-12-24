import type {
  CoverageValues,
  PatientCoverages,
  Procedure,
  ProcedureQuantity,
  TreatmentPlanStatus,
} from '@dental-clinic/shared'

export const statusLabels: Record<TreatmentPlanStatus, string> = {
  PENDING: 'Pendiente',
  APPROVED: 'Aprobado',
  REJECTED: 'Rechazado',
  COMPLETED: 'Finalizado',
}

export type PlanLine = CoverageValues & {
  key: number | string
  name: string
  unitPrice: number
}

// How the plan is going to be with the current prices and coverages, before
// saving it: a line for each unit, as the API does.
export const previewLines = (
  chosen: ProcedureQuantity[],
  procedures: Procedure[],
  coverages: PatientCoverages['coverages'],
): PlanLine[] =>
  chosen.flatMap(({ procedureId, quantity }) => {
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

// Why the prices are what they are.
export const describeCoverage = ({ insurancePlan }: PatientCoverages) => {
  if (!insurancePlan) return 'No tiene obra social: paga como particular.'
  const { code, insurer } = insurancePlan
  return insurer.hasAgreement
    ? `Con la cobertura de ${insurer.name}, plan ${code}.`
    : `${insurer.name} no tiene convenio: paga como particular.`
}
