import type { DraftUser, NewUser, User } from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { User as UserRow } from '../../generated/prisma/client'
import { isUniqueViolation } from '../../lib/prisma-errors'
import { hashPassword } from '../auth/passwords'

export type UserFailure =
  | 'not_found'
  | 'username_taken'
  | 'practitioner_taken'
  | 'practitioner_not_found'
  | 'own_access'

export type SaveUserResult =
  { ok: true; user: User } | { ok: false; reason: UserFailure }

// Field by field, so the hash of the password never leaves the server.
export const toUser = (row: UserRow): User => ({
  id: row.id,
  username: row.username,
  role: row.role,
  isActive: row.isActive,
  firstName: row.firstName,
  lastName: row.lastName,
  practitionerId: row.practitionerId,
})

export const listUsers = async (): Promise<User[]> => {
  const rows = await prisma.user.findMany({
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
  })
  return rows.map(toUser)
}

// A practitioner has the name of their record, and a receptionist has no
// record. Null when the practitioner does not exist.
const resolveRole = async ({
  role,
  practitionerId,
  firstName,
  lastName,
}: DraftUser) => {
  if (role === 'RECEPTIONIST' || practitionerId === null) {
    return { role, practitionerId: null, firstName, lastName }
  }
  const practitioner = await prisma.practitioner.findUnique({
    where: { id: practitionerId },
    select: { firstName: true, lastName: true },
  })
  return practitioner && { role, practitionerId, ...practitioner }
}

const findTaken = async (
  { username, practitionerId, role }: DraftUser,
  id?: number,
): Promise<UserFailure | null> => {
  const rows = await prisma.user.findMany({
    where: {
      id: { not: id },
      OR: [
        { username },
        ...(role === 'PRACTITIONER' ? [{ practitionerId }] : []),
      ],
    },
    select: { username: true },
  })
  if (rows.length === 0) return null
  return rows.some((row) => row.username === username)
    ? 'username_taken'
    : 'practitioner_taken'
}

const save = async (write: () => Promise<UserRow>): Promise<SaveUserResult> => {
  try {
    return { ok: true, user: toUser(await write()) }
  } catch (error) {
    // Only if somebody took it after findTaken looked.
    if (isUniqueViolation(error)) return { ok: false, reason: 'username_taken' }
    throw error
  }
}

export const createUser = async ({
  password,
  ...draft
}: NewUser): Promise<SaveUserResult> => {
  const taken = await findTaken(draft)
  if (taken) return { ok: false, reason: taken }
  const role = await resolveRole(draft)
  if (!role) return { ok: false, reason: 'practitioner_not_found' }

  const { username, isActive } = draft
  const passwordHash = await hashPassword(password)
  return save(() =>
    prisma.user.create({
      data: { username, isActive, passwordHash, ...role },
    }),
  )
}

export const updateUser = async (
  id: number,
  draft: DraftUser,
  currentUserId: number,
): Promise<SaveUserResult> => {
  if ((await prisma.user.count({ where: { id } })) === 0) {
    return { ok: false, reason: 'not_found' }
  }
  // Nobody takes away their own access, so there is always somebody who can
  // manage the users.
  const losesAccess = !draft.isActive || draft.role !== 'PRACTITIONER'
  if (id === currentUserId && losesAccess) {
    return { ok: false, reason: 'own_access' }
  }
  const taken = await findTaken(draft, id)
  if (taken) return { ok: false, reason: taken }
  const role = await resolveRole(draft)
  if (!role) return { ok: false, reason: 'practitioner_not_found' }

  const { username, isActive } = draft
  return save(() =>
    prisma.user.update({
      where: { id },
      data: {
        username,
        isActive,
        ...role,
        // Whoever is deactivated does not come back with an old session.
        ...(isActive ? {} : { sessions: { deleteMany: {} } }),
      },
    }),
  )
}

// For who forgot it. It closes the sessions of that user.
export const resetPassword = async (id: number, password: string) => {
  if ((await prisma.user.count({ where: { id } })) === 0) return false

  const passwordHash = await hashPassword(password)
  await prisma.user.update({
    where: { id },
    data: { passwordHash, sessions: { deleteMany: {} } },
  })
  return true
}
