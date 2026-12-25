import {
  appointmentStatuses,
  dayEnd,
  dayStart,
  monthRange,
  planTotals,
  toCents,
  type MonthlyReport,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'

const findPerformedItems = async (range: { gte: Date; lte: Date }) => {
  const rows = await prisma.treatmentPlanItem.findMany({
    where: { performedOn: range, treatmentPlan: { status: { not: 'VOIDED' } } },
    select: {
      unitPrice: true,
      coveragePercentage: true,
      coverageAmount: true,
      procedure: { select: { id: true, name: true } },
    },
  })
  return rows.map(({ procedure, ...values }) => ({
    procedure,
    unitPrice: values.unitPrice.toNumber(),
    coveragePercentage: values.coveragePercentage?.toNumber() ?? null,
    coverageAmount: values.coverageAmount?.toNumber() ?? null,
  }))
}

type PerformedItem = Awaited<ReturnType<typeof findPerformedItems>>[number]

const countProcedures = (items: PerformedItem[]) => {
  const procedures = new Map<number, MonthlyReport['procedures'][number]>()
  for (const { procedure, unitPrice } of items) {
    const { count, price } = procedures.get(procedure.id) ?? {
      count: 0,
      price: 0,
    }
    procedures.set(procedure.id, {
      ...procedure,
      count: count + 1,
      price: toCents(price + unitPrice),
    })
  }
  return [...procedures.values()].sort(
    (a, b) =>
      b.count - a.count || b.price - a.price || a.name.localeCompare(b.name),
  )
}

// A report of a 'YYYY-MM' month.
export const getMonthlyReport = async (
  month: string,
): Promise<MonthlyReport> => {
  const { from, to } = monthRange(month)
  // For the DATE columns, which are read as midnight UTC.
  const days = { gte: new Date(from), lte: new Date(to) }

  const [items, payments, appointments] = await Promise.all([
    findPerformedItems(days),
    prisma.payment.groupBy({
      by: ['method'],
      where: { paidOn: days, voidedOn: null },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.appointment.groupBy({
      by: ['status'],
      where: { startsAt: { gte: dayStart(from), lt: dayEnd(to) } },
      _count: { _all: true },
    }),
  ])

  const byMethod = payments
    .map(({ method, _sum, _count }) => ({
      method,
      count: _count._all,
      total: _sum.amount?.toNumber() ?? 0,
    }))
    .sort((a, b) => b.total - a.total)
  const statuses = new Map(
    appointments.map(({ status, _count }) => [status, _count._all]),
  )

  return {
    performed: { count: items.length, ...planTotals(items) },
    collected: {
      total: toCents(byMethod.reduce((sum, { total }) => sum + total, 0)),
      byMethod,
    },
    appointments: Object.fromEntries(
      appointmentStatuses.map((status) => [status, statuses.get(status) ?? 0]),
    ) as MonthlyReport['appointments'],
    procedures: countProcedures(items),
  }
}
