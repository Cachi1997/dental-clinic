import { createHash, randomBytes } from 'node:crypto'
import type { User } from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { Prisma } from '../../generated/prisma/client'
import { toUser } from '../users/users.service'

// A working day, because the computer of the reception is shared.
export const SESSION_MS = 12 * 60 * 60 * 1000

// Only the hash is stored: whoever reads the table cannot use the sessions. The
// token is random, so it does not need a slow hash as passwords do.
export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex')

export const createSession = async (
  userId: number,
  client: Prisma.TransactionClient = prisma,
) => {
  const token = randomBytes(32).toString('base64url')
  await client.session.deleteMany({ where: { expiresAt: { lt: new Date() } } })
  await client.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(Date.now() + SESSION_MS),
    },
  })
  return token
}

export const findSessionUser = async (token: string): Promise<User | null> => {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  })
  const isValid =
    session && session.expiresAt > new Date() && session.user.isActive
  return isValid ? toUser(session.user) : null
}

export const deleteSession = (token: string) =>
  prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } })
