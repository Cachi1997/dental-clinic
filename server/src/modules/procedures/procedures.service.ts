import type { DraftProcedure, Procedure } from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { Procedure as ProcedureRow } from '../../generated/prisma/client'
import { isExclusionViolation, retryIfCancelled } from '../../lib/prisma-errors'

export type SaveProcedureResult =
  | { ok: true; procedure: Procedure }
  | { ok: false; reason: 'not_found' | 'name_taken' }

const toProcedure = (row: ProcedureRow): Procedure => ({
  id: row.id,
  name: row.name,
  // Prisma gives an object that keeps every decimal. Two of them fit in a
  // number without losing anything.
  price: row.price.toNumber(),
  durationMinutes: row.durationMinutes,
  description: row.description,
  isActive: row.isActive,
})

const save = async (
  write: () => Promise<ProcedureRow>,
): Promise<SaveProcedureResult> => {
  try {
    return { ok: true, procedure: toProcedure(await retryIfCancelled(write)) }
  } catch (error) {
    if (isExclusionViolation(error, 'procedures_name_excl')) {
      return { ok: false, reason: 'name_taken' }
    }
    throw error
  }
}

export const listProcedures = async (): Promise<Procedure[]> => {
  const rows = await prisma.procedure.findMany({
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
  })
  return rows.map(toProcedure)
}

export const findProcedure = async (id: number): Promise<Procedure | null> => {
  const row = await prisma.procedure.findUnique({ where: { id } })
  return row ? toProcedure(row) : null
}

export const createProcedure = (draft: DraftProcedure) =>
  save(() => prisma.procedure.create({ data: draft }))

export const updateProcedure = async (
  id: number,
  draft: DraftProcedure,
): Promise<SaveProcedureResult> => {
  if (!(await findProcedure(id))) return { ok: false, reason: 'not_found' }
  return save(() => prisma.procedure.update({ where: { id }, data: draft }))
}
