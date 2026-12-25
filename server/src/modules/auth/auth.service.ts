import type { ChangePassword, Login, Setup, User } from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import { toUser } from '../users/users.service'
import { addFailure, clearFailures, mustWait } from './login-attempts'
import { checkPassword, hashPassword } from './passwords'
import { createSession } from './sessions'

export type LoginResult =
  | { ok: true; user: User; token: string }
  | { ok: false; reason: 'wrong' | 'too_many_attempts' }

export const needsSetup = async () => (await prisma.user.count()) === 0

export const login = async ({
  username,
  password,
}: Login): Promise<LoginResult> => {
  if (mustWait(username)) return { ok: false, reason: 'too_many_attempts' }

  const user = await prisma.user.findUnique({ where: { username } })
  const isRight = await checkPassword(password, user?.passwordHash)
  // An inactive user gets the same answer as a wrong password.
  if (!user || !isRight || !user.isActive) {
    addFailure(username)
    return { ok: false, reason: 'wrong' }
  }
  clearFailures(username)
  return { ok: true, user: toUser(user), token: await createSession(user.id) }
}

// Creates the first user, once. It uses the practitioner with that document if
// they are already loaded. Null when there are users.
export const setUp = async ({
  username,
  password,
  ...draft
}: Setup): Promise<{ user: User; token: string } | null> => {
  const passwordHash = await hashPassword(password)
  return prisma.$transaction(async (tx) => {
    // Two requests at the same time would both see that there are no users.
    await tx.$executeRaw`LOCK TABLE users IN EXCLUSIVE MODE`
    if ((await tx.user.count()) > 0) return null

    const { documentType, documentNumber } = draft
    const { id, firstName, lastName } = await tx.practitioner.upsert({
      where: {
        documentType_documentNumber: { documentType, documentNumber },
      },
      create: draft,
      update: {},
    })
    const user = await tx.user.create({
      data: {
        username,
        passwordHash,
        role: 'PRACTITIONER',
        practitionerId: id,
        firstName,
        lastName,
      },
    })
    return { user: toUser(user), token: await createSession(user.id, tx) }
  })
}

// The other sessions of the user are closed: somebody else may have been using
// the old password.
export const changePassword = async (
  { id, username }: User,
  { currentPassword, password }: ChangePassword,
): Promise<LoginResult> => {
  if (mustWait(username)) return { ok: false, reason: 'too_many_attempts' }

  const { passwordHash } = await prisma.user.findUniqueOrThrow({
    where: { id },
  })
  if (!(await checkPassword(currentPassword, passwordHash))) {
    addFailure(username)
    return { ok: false, reason: 'wrong' }
  }
  const newHash = await hashPassword(password)
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id },
      data: { passwordHash: newHash },
    })
    await tx.session.deleteMany({ where: { userId: id } })
    return { ok: true, user: toUser(user), token: await createSession(id, tx) }
  })
}
