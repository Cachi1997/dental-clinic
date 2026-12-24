import {
  reviseItems,
  today,
  type DraftTreatmentPlan,
  type ProcedureQuantity,
  type TreatmentPlan,
  type TreatmentPlanAnswer,
  type TreatmentPlanRevision,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { Prisma } from '../../generated/prisma/client'
import { findPatientCoverages } from '../insurance-plans/coverages.service'

export type TreatmentPlanFailure =
  | 'not_found'
  | 'already_answered'
  | 'not_pending'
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
  practitioner: {
    select: { id: true, firstName: true, lastName: true, licenseNumber: true },
  },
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

// What is needed to make items: the current prices and coverages.
const findSources = async (patientId: number, chosen: ProcedureQuantity[]) => {
  const [patientCoverages, procedures] = await Promise.all([
    findPatientCoverages(patientId),
    prisma.procedure.findMany({
      where: { id: { in: chosen.map(({ procedureId }) => procedureId) } },
      select: { id: true, price: true, isActive: true },
    }),
  ])
  return patientCoverages && { ...patientCoverages, procedures }
}

type Sources = NonNullable<Awaited<ReturnType<typeof findSources>>>

// The prices and the coverages are copied here, once. Later changes to the
// catalogue, to the plan or to the insurance of the patient do not reach the
// items that already exist.
const buildItems = (
  chosen: ProcedureQuantity[],
  { procedures, coverages }: Sources,
) => {
  const items = []
  for (const { procedureId, quantity } of chosen) {
    const procedure = procedures.find(({ id }) => id === procedureId)
    if (!procedure) return { ok: false, reason: 'procedure_not_found' } as const
    if (!procedure.isActive) {
      return { ok: false, reason: 'procedure_inactive' } as const
    }
    const coverage = coverages.find((item) => item.procedure.id === procedureId)
    // One item for each unit.
    for (let unit = 0; unit < quantity; unit++) {
      items.push({
        procedureId,
        unitPrice: procedure.price,
        coveragePercentage: coverage?.coveragePercentage ?? null,
        coverageAmount: coverage?.coverageAmount ?? null,
      })
    }
  }
  return { ok: true, items } as const
}

const checkPractitioner = async (id: number) => {
  const practitioner = await prisma.practitioner.findUnique({
    where: { id },
    select: { isActive: true },
  })
  if (!practitioner) return 'practitioner_not_found'
  return practitioner.isActive ? null : 'practitioner_inactive'
}

export const createTreatmentPlan = async ({
  patientId,
  practitionerId,
  procedures: chosen,
}: DraftTreatmentPlan): Promise<SaveTreatmentPlanResult> => {
  const [sources, practitionerFailure] = await Promise.all([
    findSources(patientId, chosen),
    checkPractitioner(practitionerId),
  ])
  if (!sources) return { ok: false, reason: 'patient_not_found' }
  if (practitionerFailure) return { ok: false, reason: practitionerFailure }

  const built = buildItems(chosen, sources)
  if (!built.ok) return built

  const row = await prisma.treatmentPlan.create({
    data: {
      patientId,
      practitionerId,
      createdOn: new Date(today()),
      items: { create: built.items },
    },
    include: withDetails,
  })
  return { ok: true, treatmentPlan: toTreatmentPlan(row) }
}

// Corrects a pending plan. Once the patient has answered, what they answered to
// cannot change.
export const reviseTreatmentPlan = async (
  id: number,
  { practitionerId, procedures: chosen }: TreatmentPlanRevision,
): Promise<SaveTreatmentPlanResult> => {
  const current = await prisma.treatmentPlan.findUnique({
    where: { id },
    select: { patientId: true, practitionerId: true },
  })
  if (!current) return { ok: false, reason: 'not_found' }

  // The plan can keep a practitioner who is not active anymore.
  if (practitionerId !== current.practitionerId) {
    const failure = await checkPractitioner(practitionerId)
    if (failure) return { ok: false, reason: failure }
  }
  const sources = await findSources(current.patientId, chosen)
  if (!sources) return { ok: false, reason: 'patient_not_found' }

  return prisma.$transaction(async (tx) => {
    // Changes nothing, but locks the row: an answer or another correction that
    // arrives now waits until this one ends.
    const { count } = await tx.treatmentPlan.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'PENDING' },
    })
    if (count === 0) return { ok: false, reason: 'not_pending' }

    const items = await tx.treatmentPlanItem.findMany({
      where: { treatmentPlanId: id },
      orderBy: { id: 'asc' },
      select: { id: true, procedure: { select: { id: true } } },
    })
    const { removed, added } = reviseItems(items, chosen)
    const built = buildItems(added, sources)
    if (!built.ok) return built

    const row = await tx.treatmentPlan.update({
      where: { id },
      data: {
        practitionerId,
        items: {
          deleteMany: { id: { in: removed.map((item) => item.id) } },
          create: built.items,
        },
      },
      include: withDetails,
    })
    return { ok: true, treatmentPlan: toTreatmentPlan(row) }
  })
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
