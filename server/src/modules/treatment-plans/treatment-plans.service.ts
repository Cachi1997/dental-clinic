import {
  planBalance,
  planTotals,
  reviseItems,
  today,
  type DraftTreatmentPlan,
  type ProcedureQuantity,
  type SingleVisit,
  type TreatmentPlan,
  type TreatmentPlanAnswer,
  type TreatmentPlanRevision,
} from '@dental-clinic/shared'
import { readInBatches } from '../../lib/batches'
import { prisma } from '../../prisma'
import type { Prisma } from '../../generated/prisma/client'
import { findPatientCoverages } from '../insurance-plans/coverages.service'

export type TreatmentPlanFailure =
  | 'not_found'
  | 'already_answered'
  | 'not_pending'
  | 'has_payments'
  | 'amount_changed'
  | 'not_completed'
  | 'has_performed'
  | 'has_notes'
  | 'has_insurer_payments'
  | 'item_in_use'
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
  payments: { orderBy: [{ paidOn: 'asc' }, { id: 'asc' }] },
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
  voidedOn: toDay(row.voidedOn),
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
  payments: row.payments.map((payment) => ({
    id: payment.id,
    amount: payment.amount.toNumber(),
    method: payment.method,
    paidOn: payment.paidOn.toISOString().slice(0, 10),
    voidedOn: toDay(payment.voidedOn),
  })),
})

export const listTreatmentPlans = async (
  patientId?: number,
): Promise<TreatmentPlan[]> => {
  const rows = await readInBatches((after, take) =>
    prisma.treatmentPlan.findMany({
      where: { patientId, id: { gt: after } },
      orderBy: { id: 'asc' },
      take,
      include: withDetails,
    }),
  )
  return rows
    .sort(
      (a, b) => b.createdOn.getTime() - a.createdOn.getTime() || b.id - a.id,
    )
    .map(toTreatmentPlan)
}

export const findTreatmentPlan = async (
  id: number,
  client: Prisma.TransactionClient = prisma,
): Promise<TreatmentPlan | null> => {
  const row = await client.treatmentPlan.findUnique({
    where: { id },
    include: withDetails,
  })
  return row ? toTreatmentPlan(row) : null
}

// Makes everybody else who wants to change this plan wait until the transaction
// ends. What is read after this is up to date.
export const lockTreatmentPlan = (tx: Prisma.TransactionClient, id: number) =>
  tx.$queryRaw`SELECT 1 FROM treatment_plans WHERE id = ${id} FOR UPDATE`

// If an insurer has answered for one of these items.
export const hasInsurerPayments = async (
  tx: Prisma.TransactionClient,
  treatmentPlanItem: Prisma.TreatmentPlanItemWhereInput,
) =>
  (await tx.insurerPaymentItem.count({
    where: { treatmentPlanItem, payment: { voidedOn: null } },
  })) > 0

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

// The prices, the coverages and who pays them are copied here, once. Later changes to the
// catalogue, to the plan or to the insurance of the patient do not reach the
// items that already exist.
const buildItems = (
  chosen: ProcedureQuantity[],
  { procedures, coverages, insurancePlan }: Sources,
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
        insurancePlanId: (coverage && insurancePlan?.id) ?? null,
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

// Charges a procedure that was just done: a completed plan with its item and its
// payment. Prisma saves nested records in a single transaction.
export const chargeSingleVisit = async ({
  patientId,
  practitionerId,
  procedureId,
  amount,
  method,
}: SingleVisit): Promise<SaveTreatmentPlanResult> => {
  const chosen = [{ procedureId, quantity: 1 }]
  const [sources, practitionerFailure] = await Promise.all([
    findSources(patientId, chosen),
    checkPractitioner(practitionerId),
  ])
  if (!sources) return { ok: false, reason: 'patient_not_found' }
  if (practitionerFailure) return { ok: false, reason: practitionerFailure }

  const built = buildItems(chosen, sources)
  if (!built.ok) return built
  const { patient } = planTotals(
    built.items.map((item) => ({
      ...item,
      unitPrice: item.unitPrice.toNumber(),
    })),
  )
  if (patient !== amount) return { ok: false, reason: 'amount_changed' }

  const now = new Date(today())
  const row = await prisma.treatmentPlan.create({
    data: {
      patientId,
      practitionerId,
      status: 'COMPLETED',
      createdOn: now,
      approvedOn: now,
      completedOn: now,
      items: {
        create: built.items.map((item) => ({ ...item, performedOn: now })),
      },
      payments: { create: { amount, method, paidOn: now } },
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
    await lockTreatmentPlan(tx, id)
    const plan = await findTreatmentPlan(id, tx)
    if (plan?.status !== 'PENDING') return { ok: false, reason: 'not_pending' }

    const { removed, added } = reviseItems(plan.items, chosen)
    // It was marked as done and then undone, but its records are kept.
    const inUse = await tx.treatmentPlanItem.count({
      where: {
        id: { in: removed.map((item) => item.id) },
        OR: [
          { clinicalNotes: { some: {} } },
          { insurerPayments: { some: {} } },
        ],
      },
    })
    if (inUse > 0) return { ok: false, reason: 'item_in_use' }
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
export const answerTreatmentPlan = (
  id: number,
  status: TreatmentPlanAnswer,
): Promise<SaveTreatmentPlanResult> =>
  prisma.$transaction(async (tx) => {
    await lockTreatmentPlan(tx, id)
    const plan = await findTreatmentPlan(id, tx)
    if (!plan) return { ok: false, reason: 'not_found' }
    // Sending the same answer twice is not a problem.
    if (plan.status === status) return { ok: true, treatmentPlan: plan }

    const isAllowed =
      status === 'PENDING'
        ? plan.status === 'APPROVED' || plan.status === 'REJECTED'
        : plan.status === 'PENDING'
    if (!isAllowed) return { ok: false, reason: 'already_answered' }
    // A pending plan can be corrected, and it could end up costing less than
    // what was already paid.
    if (planBalance(plan).paid > 0) return { ok: false, reason: 'has_payments' }
    if (plan.items.some(({ performedOn }) => performedOn !== null)) {
      return { ok: false, reason: 'has_performed' }
    }

    const now = new Date(today())
    const row = await tx.treatmentPlan.update({
      where: { id },
      data: {
        status,
        approvedOn: status === 'APPROVED' ? now : null,
        rejectedOn: status === 'REJECTED' ? now : null,
      },
      include: withDetails,
    })
    return { ok: true, treatmentPlan: toTreatmentPlan(row) }
  })

// For a visit charged by mistake, such as to another patient. Its payments are
// voided too, so nobody owes anything.
export const voidTreatmentPlan = (
  id: number,
): Promise<SaveTreatmentPlanResult> =>
  prisma.$transaction(async (tx) => {
    await lockTreatmentPlan(tx, id)
    const plan = await findTreatmentPlan(id, tx)
    if (!plan) return { ok: false, reason: 'not_found' }
    if (plan.status === 'VOIDED') return { ok: true, treatmentPlan: plan }
    if (plan.status !== 'COMPLETED') {
      return { ok: false, reason: 'not_completed' }
    }
    // The clinical notes say that it was done.
    const notes = await tx.clinicalNote.count({
      where: { treatmentPlanItem: { treatmentPlanId: id }, correctedBy: null },
    })
    if (notes > 0) return { ok: false, reason: 'has_notes' }
    if (await hasInsurerPayments(tx, { treatmentPlanId: id })) {
      return { ok: false, reason: 'has_insurer_payments' }
    }

    const now = new Date(today())
    const row = await tx.treatmentPlan.update({
      where: { id },
      data: {
        status: 'VOIDED',
        voidedOn: now,
        payments: {
          updateMany: { where: { voidedOn: null }, data: { voidedOn: now } },
        },
      },
      include: withDetails,
    })
    return { ok: true, treatmentPlan: toTreatmentPlan(row) }
  })
