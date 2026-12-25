import type {
  Coverage,
  DraftCoverages,
  PatientCoverages,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import { findPlan } from './insurance-plans.service'

export type SaveCoveragesResult =
  | { ok: true; coverages: Coverage[] }
  | { ok: false; reason: 'plan_not_found' | 'procedure_not_found' }

const readCoverages = async (planId: number): Promise<Coverage[]> => {
  const rows = await prisma.coverage.findMany({
    where: { insurancePlanId: planId },
    orderBy: { procedure: { name: 'asc' } },
    include: { procedure: { select: { id: true, name: true } } },
  })
  return rows.map((row) => ({
    procedure: row.procedure,
    coveragePercentage: row.coveragePercentage?.toNumber() ?? null,
    coverageAmount: row.coverageAmount?.toNumber() ?? null,
  }))
}

// Returns null when that insurer does not have the plan.
export const listCoverages = async (
  insurerId: number,
  planId: number,
): Promise<Coverage[] | null> =>
  (await findPlan(insurerId, planId)) ? readCoverages(planId) : null

// Replaces all the coverages of the plan. A procedure that is not in the list
// is no longer covered.
export const saveCoverages = async (
  insurerId: number,
  planId: number,
  { coverages }: DraftCoverages,
): Promise<SaveCoveragesResult> => {
  if (!(await findPlan(insurerId, planId))) {
    return { ok: false, reason: 'plan_not_found' }
  }

  const found = await prisma.procedure.count({
    where: { id: { in: coverages.map(({ procedureId }) => procedureId) } },
  })
  if (found < coverages.length) {
    return { ok: false, reason: 'procedure_not_found' }
  }

  // Prisma does it all in one transaction, so the plan never stays without
  // coverages halfway.
  await prisma.insurancePlan.update({
    where: { id: planId },
    data: {
      coverages: {
        deleteMany: {
          procedureId: { notIn: coverages.map((item) => item.procedureId) },
        },
        // Not deleting the ones that stay keeps the history of changes clear.
        upsert: coverages.map((coverage) => ({
          where: {
            insurancePlanId_procedureId: {
              insurancePlanId: planId,
              procedureId: coverage.procedureId,
            },
          },
          create: coverage,
          update: coverage,
        })),
      },
    },
  })
  return { ok: true, coverages: await readCoverages(planId) }
}

// What applies to a patient today. The coverages of an insurer without an
// agreement are kept, but its patients pay in full. Returns null when the
// patient does not exist.
export const findPatientCoverages = async (
  patientId: number,
): Promise<PatientCoverages | null> => {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    select: {
      insurancePlan: {
        select: {
          id: true,
          code: true,
          insurer: { select: { name: true, hasAgreement: true } },
        },
      },
    },
  })
  if (!patient) return null

  const { insurancePlan: plan } = patient
  return {
    insurancePlan: plan && { code: plan.code, insurer: plan.insurer },
    coverages: plan?.insurer.hasAgreement ? await readCoverages(plan.id) : [],
  }
}
