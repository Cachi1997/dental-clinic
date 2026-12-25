import type { DraftPractitioner, Practitioner } from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { Practitioner as PractitionerRow } from '../../generated/prisma/client'
import { isUniqueViolation } from '../../lib/prisma-errors'

export type CreatePractitionerResult =
  | { ok: true; practitioner: Practitioner }
  | { ok: false; reason: 'document_taken' }

export type UpdatePractitionerResult =
  | { ok: true; practitioner: Practitioner }
  | { ok: false; reason: 'not_found' | 'document_taken' }

const toPractitioner = (row: PractitionerRow): Practitioner => ({
  id: row.id,
  firstName: row.firstName,
  lastName: row.lastName,
  documentType: row.documentType,
  documentNumber: row.documentNumber,
  licenseNumber: row.licenseNumber,
  isActive: row.isActive,
})

export const listPractitioners = async ({ activeOnly = false } = {}): Promise<
  Practitioner[]
> => {
  const rows = await prisma.practitioner.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
  })
  return rows.map(toPractitioner)
}

export const findPractitioner = async (
  id: number,
): Promise<Practitioner | null> => {
  const row = await prisma.practitioner.findUnique({ where: { id } })
  return row ? toPractitioner(row) : null
}

export const createPractitioner = async (
  draft: DraftPractitioner,
): Promise<CreatePractitionerResult> => {
  try {
    const row = await prisma.practitioner.create({ data: draft })
    return { ok: true, practitioner: toPractitioner(row) }
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: 'document_taken' }
    throw error
  }
}

export const updatePractitioner = async (
  id: number,
  draft: DraftPractitioner,
): Promise<UpdatePractitionerResult> => {
  if (!(await findPractitioner(id))) return { ok: false, reason: 'not_found' }

  try {
    const { firstName, lastName } = draft
    const [row] = await prisma.$transaction([
      prisma.practitioner.update({ where: { id }, data: draft }),
      // Their user keeps a copy of the name.
      prisma.user.updateMany({
        where: { practitionerId: id },
        data: { firstName, lastName },
      }),
    ])
    return { ok: true, practitioner: toPractitioner(row) }
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: 'document_taken' }
    throw error
  }
}
