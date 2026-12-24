import {
  today,
  type DraftTreatmentPlan,
  type TreatmentPlan,
  type TreatmentPlanAnswer,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { Prisma } from '../../generated/prisma/client'
import { findPatientCoverages } from '../insurance-plans/coverages.service'

export type TreatmentPlanFailure =
  | 'not_found'
  | 'already_answered'
  | 'patient_not_found'
  | 'practitioner_not_found'
  | 'practitioner_inactive'
  | 'procedure_not_found'
  | 'procedure_inactive'

export type SaveTreatmentPlanResult =
  | { ok: true; treatmentPlan: TreatmentPlan }
  | { ok: false; reason: TreatmentPlanFailure }

const withDetails = {
  patient: { select: { id: true, firstName: true, lastName: true } },
  practitioner: { select: { id: true, firstName: true, lastName: true } },
  items: {
    orderBy: { id: 'asc' },
    include: { procedure: { select: { id: true, name: true } } },
  },
} satisfies Prisma.TreatmentPlanInclude

type TreatmentPlanRow = Prisma.TreatmentPlanGetPayload<{
  include: typeof withDetails
}>

// DATE columns are a Date at midnight UTC.
const toDay = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null

const toTreatmentPlan = (row: TreatmentPlanRow): TreatmentPlan => ({
  id: row.id,
  status: row.status,
  createdOn: row.createdOn.toISOString().slice(0, 10),
  approvedOn: toDay(row.approvedOn),
  rejectedOn: toDay(row.rejectedOn),
  completedOn: toDay(row.completedOn),
  patient: row.patient,
  practitioner: row.practitioner,
  items: row.items.map((item) => ({
    id: item.id,
    procedure: item.procedure,
    unitPrice: item.unitPrice.toNumber(),
    coveragePercentage: item.coveragePercentage?.toNumber() ?? null,
    coverageAmount: item.coverageAmount?.toNumber() ?? null,
    performedOn: toDay(item.performedOn),
  })),
})

export const listTreatmentPlans = async (
  patientId?: number,
): Promise<TreatmentPlan[]> => {
  const rows = await prisma.treatmentPlan.findMany({
    where: { patientId },
    orderBy: [{ createdOn: 'desc' }, { id: 'desc' }],
    include: withDetails,
  })
  return rows.map(toTreatmentPlan)
}

export const findTreatmentPlan = async (
  id: number,
): Promise<TreatmentPlan | null> => {
  const row = await prisma.treatmentPlan.findUnique({
    where: { id },
    include: withDetails,
  })
  return row ? toTreatmentPlan(row) : null
}

// The prices and the coverages are copied here, once. Later changes to the
// catalogue, to the plan or to the insurance of the patient do not reach the
// treatment plans that already exist.
export const createTreatmentPlan = async ({
  patientId,
  practitionerId,
  procedures: chosen,
}: DraftTreatmentPlan): Promise<SaveTreatmentPlanResult> => {
  const [patientCoverages, practitioner, procedures] = await Promise.all([
    findPatientCoverages(patientId),
    prisma.practitioner.findUnique({
      where: { id: practitionerId },
      select: { isActive: true },
    }),
    prisma.procedure.findMany({
      where: { id: { in: chosen.map(({ procedureId }) => procedureId) } },
      select: { id: true, price: true, isActive: true },
    }),
  ])
  if (!patientCoverages) return { ok: false, reason: 'patient_not_found' }
  if (!practitioner) return { ok: false, reason: 'practitioner_not_found' }
  if (!practitioner.isActive) {
    return { ok: false, reason: 'practitioner_inactive' }
  }
  if (procedures.length < chosen.length) {
    return { ok: false, reason: 'procedure_not_found' }
  }
  if (procedures.some(({ isActive }) => !isActive)) {
    return { ok: false, reason: 'procedure_inactive' }
  }

  const items = chosen.flatMap(({ procedureId, quantity }) => {
    const { price } = procedures.find(({ id }) => id === procedureId)!
    const coverage = patientCoverages.coverages.find(
      ({ procedure }) => procedure.id === procedureId,
    )
    // One item for each unit.
    return Array.from({ length: quantity }, () => ({
      procedureId,
      unitPrice: price,
      coveragePercentage: coverage?.coveragePercentage ?? null,
      coverageAmount: coverage?.coverageAmount ?? null,
    }))
  })

  const row = await prisma.treatmentPlan.create({
    data: {
      patientId,
      practitionerId,
      createdOn: new Date(today()),
      items: { create: items },
    },
    include: withDetails,
  })
  return { ok: true, treatmentPlan: toTreatmentPlan(row) }
}

// A pending plan is approved or rejected, and an answer can be undone. To
// change from one answer to the other it goes back to pending first.
export const answerTreatmentPlan = async (
  id: number,
  status: TreatmentPlanAnswer,
): Promise<SaveTreatmentPlanResult> => {
  const now = new Date(today())
  // The current status is part of the condition, so of two answers that arrive
  // at the same time only the first one is saved.
  const { count } = await prisma.treatmentPlan.updateMany({
    where: {
      id,
      status:
        status === 'PENDING' ? { in: ['APPROVED', 'REJECTED'] } : 'PENDING',
    },
    data: {
      status,
      approvedOn: status === 'APPROVED' ? now : null,
      rejectedOn: status === 'REJECTED' ? now : null,
    },
  })

  const treatmentPlan = await findTreatmentPlan(id)
  if (!treatmentPlan) return { ok: false, reason: 'not_found' }
  // Sending the same answer twice is not a problem.
  if (count === 0 && treatmentPlan.status !== status) {
    return { ok: false, reason: 'already_answered' }
  }
  return { ok: true, treatmentPlan }
}
