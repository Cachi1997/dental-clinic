import {
  auditPageSchema,
  type AuditPage,
  type AuditTable,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'

const PAGE_SIZE = 50

// The tables whose rows belong to a record of another one, and have its id.
const parts: Partial<Record<AuditTable, AuditTable[]>> = {
  patients: ['patient_files'],
  appointments: ['appointment_procedures'],
  treatment_plans: ['treatment_plan_items', 'payments'],
  opening_profiles: ['opening_ranges'],
  insurance_plans: ['coverages'],
  insurer_payments: ['insurer_payment_items'],
}

export type AuditFilters = {
  table?: AuditTable
  recordId?: number
  // Only what is older than this one.
  before?: number
}

const fullName = (row: { firstName: string; lastName: string }) =>
  `${row.lastName}, ${row.firstName}`

const person = { id: true, firstName: true, lastName: true }

// How to name the ids that a row can have.
const finders: Record<
  string,
  (where: { id: { in: number[] } }) => Promise<[id: number, name: string][]>
> = {
  patient_id: async (where) =>
    (await prisma.patient.findMany({ where, select: person })).map((row) => [
      row.id,
      fullName(row),
    ]),
  practitioner_id: async (where) =>
    (await prisma.practitioner.findMany({ where, select: person })).map(
      (row) => [row.id, fullName(row)],
    ),
  chair_id: async (where) =>
    (await prisma.chair.findMany({ where })).map((row) => [
      row.id,
      `Sillón ${row.number}`,
    ]),
  procedure_id: async (where) =>
    (await prisma.procedure.findMany({ where })).map((row) => [
      row.id,
      row.name,
    ]),
  insurer_id: async (where) =>
    (await prisma.insurer.findMany({ where })).map((row) => [row.id, row.name]),
  treatment_plan_item_id: async (where) =>
    (
      await prisma.treatmentPlanItem.findMany({
        where,
        include: {
          procedure: true,
          treatmentPlan: { select: { patient: { select: person } } },
        },
      })
    ).map((row) => [
      row.id,
      `${row.procedure.name} de ${fullName(row.treatmentPlan.patient)}`,
    ]),
  insurance_plan_id: async (where) =>
    (
      await prisma.insurancePlan.findMany({ where, include: { insurer: true } })
    ).map((row) => [row.id, `${row.insurer.name} ${row.code}`]),
}

const findNames = async (rows: AuditPage['logs'][number]['newData'][]) => {
  const names = await Promise.all(
    Object.entries(finders).map(async ([column, find]) => {
      const ids = new Set(
        rows.map((row) => row?.[column]).filter((id) => typeof id === 'number'),
      )
      const found = ids.size > 0 ? await find({ id: { in: [...ids] } }) : []
      return [column, Object.fromEntries(found)] as const
    }),
  )
  return Object.fromEntries(names)
}

// The last changes first.
export const listAuditLogs = async ({
  table,
  recordId,
  before,
}: AuditFilters): Promise<AuditPage> => {
  const rows = await prisma.auditLog.findMany({
    where: {
      tableName: table && { in: [table, ...(parts[table] ?? [])] },
      recordId,
      id: before === undefined ? undefined : { lt: before },
    },
    include: { user: { select: person } },
    orderBy: { id: 'desc' },
    // One more tells whether there are others.
    take: PAGE_SIZE + 1,
  })

  // The database wrote the rows, so their shape is checked here.
  const logs = auditPageSchema.shape.logs.parse(
    rows
      .slice(0, PAGE_SIZE)
      .map((row) => ({ ...row, occurredAt: row.occurredAt.toISOString() })),
  )
  return {
    logs,
    names: await findNames(
      logs.flatMap(({ oldData, newData }) => [oldData, newData]),
    ),
    hasMore: rows.length > PAGE_SIZE,
  }
}
