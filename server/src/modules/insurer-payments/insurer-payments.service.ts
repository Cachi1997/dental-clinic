import {
  insurerShare,
  toCents,
  today,
  type DraftInsurerPayment,
  type InsurerBalance,
  type InsurerClaim,
  type InsurerPayment,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import { Prisma } from '../../generated/prisma/client'

export type InsurerPaymentFailure =
  | { reason: 'insurer_not_found' | 'payment_not_found' | 'has_later_payments' }
  // The index is the one of the item in the draft.
  | {
      reason: 'item_not_available' | 'over_balance' | 'before_performed'
      index: number
    }

export type SaveInsurerPaymentResult =
  | { ok: true; payment: InsurerPayment }
  | ({ ok: false } & InsurerPaymentFailure)

// DATE columns are a Date at midnight UTC.
const toDay = (date: Date) => date.toISOString().slice(0, 10)

const person = { id: true, firstName: true, lastName: true }

const itemDetails = {
  id: true,
  treatmentPlanId: true,
  performedOn: true,
  procedure: { select: { id: true, name: true } },
  treatmentPlan: { select: { patient: { select: person } } },
  insurancePlan: { select: { id: true, code: true, insurerId: true } },
} satisfies Prisma.TreatmentPlanItemSelect

type ItemRow = Prisma.TreatmentPlanItemGetPayload<{
  select: typeof itemDetails
}>

const toCoveredItem = (row: ItemRow) => ({
  treatmentPlanItemId: row.id,
  treatmentPlanId: row.treatmentPlanId,
  performedOn: row.performedOn && toDay(row.performedOn),
  procedure: row.procedure,
  patient: row.treatmentPlan.patient,
  // The database requires it for every item that has a coverage.
  insurancePlan: { id: row.insurancePlan!.id, code: row.insurancePlan!.code },
})

const isValid = { payment: { voidedOn: null } }

// The work already done that the insurers have not finished paying, from the
// oldest. What is closed stays out of the query, so it does not grow with time.
const findClaims = async (
  insurerId?: number,
  client: Prisma.TransactionClient = prisma,
): Promise<(InsurerClaim & { insurerId: number })[]> => {
  const rows = await client.treatmentPlanItem.findMany({
    where: {
      performedOn: { not: null },
      treatmentPlan: { status: { not: 'VOIDED' } },
      insurancePlan: { insurerId },
      insurerPayments: { none: { ...isValid, isFinal: true } },
    },
    select: {
      ...itemDetails,
      unitPrice: true,
      coveragePercentage: true,
      coverageAmount: true,
      insurerPayments: { where: isValid, select: { amount: true } },
    },
    orderBy: [{ performedOn: 'asc' }, { id: 'asc' }],
  })
  return (
    rows
      .map((row) => ({
        ...toCoveredItem(row),
        performedOn: toDay(row.performedOn!),
        insurerId: row.insurancePlan!.insurerId,
        covered: insurerShare(row.unitPrice.toNumber(), {
          coveragePercentage: row.coveragePercentage?.toNumber() ?? null,
          coverageAmount: row.coverageAmount?.toNumber() ?? null,
        }),
        paid: toCents(
          row.insurerPayments.reduce(
            (total, { amount }) => total + amount.toNumber(),
            0,
          ),
        ),
        isDisputed: row.insurerPayments.length > 0,
      }))
      // A coverage can be 0 %, and a procedure can be free.
      .filter(({ covered }) => covered > 0)
  )
}

const insurerExists = async (id: number) =>
  (await prisma.insurer.count({ where: { id } })) > 0

// Null when the insurer does not exist.
export const listInsurerClaims = async (
  insurerId: number,
): Promise<InsurerClaim[] | null> =>
  (await insurerExists(insurerId)) ? findClaims(insurerId) : null

export const listInsurerBalances = async (): Promise<InsurerBalance[]> => {
  const balances = new Map<number, InsurerBalance>()
  for (const { insurerId, covered, paid, isDisputed } of await findClaims()) {
    const balance = balances.get(insurerId) ?? {
      insurerId,
      waiting: { count: 0, total: 0 },
      disputed: { count: 0, total: 0 },
    }
    const owed = isDisputed ? balance.disputed : balance.waiting
    owed.count += 1
    owed.total = toCents(owed.total + covered - paid)
    balances.set(insurerId, balance)
  }
  return [...balances.values()]
}

const withItems = {
  items: {
    orderBy: { treatmentPlanItemId: 'asc' },
    include: { treatmentPlanItem: { select: itemDetails } },
  },
} satisfies Prisma.InsurerPaymentInclude

const toPayment = (
  row: Prisma.InsurerPaymentGetPayload<{ include: typeof withItems }>,
): InsurerPayment => ({
  id: row.id,
  paidOn: toDay(row.paidOn),
  reference: row.reference,
  voidedOn: row.voidedOn && toDay(row.voidedOn),
  items: row.items.map(({ treatmentPlanItem, amount, isFinal }) => ({
    ...toCoveredItem(treatmentPlanItem),
    amount: amount.toNumber(),
    isFinal,
  })),
})

// The last one first. Null when the insurer does not exist.
export const listInsurerPayments = async (
  insurerId: number,
): Promise<InsurerPayment[] | null> => {
  if (!(await insurerExists(insurerId))) return null
  const rows = await prisma.insurerPayment.findMany({
    where: { insurerId },
    orderBy: [{ paidOn: 'desc' }, { id: 'desc' }],
    include: withItems,
  })
  return rows.map(toPayment)
}

// Everybody who changes these items has to wait: another payment, a correction
// of the clinical history, or voiding their treatment plan. Always in the same
// order, so two payments cannot wait for each other.
const lockPlansOf = (tx: Prisma.TransactionClient, itemIds: number[]) =>
  tx.$queryRaw`
    SELECT 1 FROM treatment_plans
    WHERE id IN (
      SELECT treatment_plan_id FROM treatment_plan_items
      WHERE id IN (${Prisma.join(itemIds)})
    )
    ORDER BY id
    FOR UPDATE`

export const createInsurerPayment = async (
  insurerId: number,
  { paidOn, reference, items }: DraftInsurerPayment,
): Promise<SaveInsurerPaymentResult> => {
  if (!(await insurerExists(insurerId))) {
    return { ok: false, reason: 'insurer_not_found' }
  }

  return prisma.$transaction(async (tx) => {
    await lockPlansOf(
      tx,
      items.map((item) => item.treatmentPlanItemId),
    )
    const claims = new Map(
      (await findClaims(insurerId, tx)).map((claim) => [
        claim.treatmentPlanItemId,
        claim,
      ]),
    )

    const lines = []
    for (const [index, item] of items.entries()) {
      const claim = claims.get(item.treatmentPlanItemId)
      if (!claim) return { ok: false, reason: 'item_not_available', index }
      if (paidOn < claim.performedOn) {
        return { ok: false, reason: 'before_performed', index }
      }
      const due = toCents(claim.covered - claim.paid)
      if (item.amount > due) return { ok: false, reason: 'over_balance', index }
      lines.push({ ...item, isFinal: item.isFinal || item.amount === due })
    }

    const row = await tx.insurerPayment.create({
      data: {
        insurerId,
        paidOn: new Date(paidOn),
        reference,
        items: { create: lines },
      },
      include: withItems,
    })
    return { ok: true, payment: toPayment(row) }
  })
}

export const voidInsurerPayment = (
  insurerId: number,
  id: number,
): Promise<SaveInsurerPaymentResult> =>
  prisma.$transaction(async (tx) => {
    const where = { id, insurerId }
    const lines = await tx.insurerPaymentItem.findMany({
      where: { payment: where },
      select: { treatmentPlanItemId: true },
    })
    if (lines.length === 0) return { ok: false, reason: 'payment_not_found' }

    const itemIds = lines.map((line) => line.treatmentPlanItemId)
    await lockPlansOf(tx, itemIds)
    // A later one was calculated with what this one paid.
    const later = await tx.insurerPaymentItem.count({
      where: {
        ...isValid,
        treatmentPlanItemId: { in: itemIds },
        insurerPaymentId: { gt: id },
      },
    })
    if (later > 0) return { ok: false, reason: 'has_later_payments' }

    // Voiding it twice keeps the first date.
    await tx.insurerPayment.updateMany({
      where: { ...where, voidedOn: null },
      data: { voidedOn: new Date(today()) },
    })
    const row = await tx.insurerPayment.findUniqueOrThrow({
      where,
      include: withItems,
    })
    return { ok: true, payment: toPayment(row) }
  })
