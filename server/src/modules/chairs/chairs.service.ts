import type { Chair, DraftChair } from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { Chair as ChairRow } from '../../generated/prisma/client'
import { isUniqueViolation } from '../../lib/prisma-errors'

export type CreateChairResult =
  { ok: true; chair: Chair } | { ok: false; reason: 'number_taken' }

export type UpdateChairResult =
  | { ok: true; chair: Chair }
  | { ok: false; reason: 'not_found' | 'number_taken' }

const toChair = (row: ChairRow): Chair => ({
  id: row.id,
  number: row.number,
  location: row.location,
  description: row.description,
})

export const listChairs = async (): Promise<Chair[]> => {
  const rows = await prisma.chair.findMany({ orderBy: { number: 'asc' } })
  return rows.map(toChair)
}

export const findChair = async (id: number): Promise<Chair | null> => {
  const row = await prisma.chair.findUnique({ where: { id } })
  return row ? toChair(row) : null
}

export const createChair = async (
  draft: DraftChair,
): Promise<CreateChairResult> => {
  try {
    const row = await prisma.chair.create({ data: draft })
    return { ok: true, chair: toChair(row) }
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: 'number_taken' }
    throw error
  }
}

export const updateChair = async (
  id: number,
  draft: DraftChair,
): Promise<UpdateChairResult> => {
  if (!(await findChair(id))) return { ok: false, reason: 'not_found' }

  try {
    const row = await prisma.chair.update({ where: { id }, data: draft })
    return { ok: true, chair: toChair(row) }
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: 'number_taken' }
    throw error
  }
}
