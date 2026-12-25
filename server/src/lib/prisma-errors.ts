import { Prisma } from '../generated/prisma/client'

// P2002: a value already exists in a unique column. Services check for
// duplicates before writing, but two requests can pass that check at the same
// time; the unique index then rejects the second one with this error.
export const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002'

// P2039: the row conflicts with another one in an EXCLUDE constraint. Prisma
// only gives the constraint inside the message of the database, whose text
// depends on its language, but the name is always there.
export const isExclusionViolation = (error: unknown, constraint: string) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2039' &&
  error.message.includes(constraint)

const MAX_ATTEMPTS = 3

// P2034: two writes were waiting for each other, and the database cancelled one
// so the other could go on. It happens when two rows of an EXCLUDE constraint
// arrive at the same time. The cancelled one left nothing behind, and trying
// again finds the row of the other.
const isCancelled = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2034'

export const retryIfCancelled = async <Result>(
  write: () => Promise<Result>,
): Promise<Result> => {
  for (let attempt = 1; ; attempt++) {
    try {
      return await write()
    } catch (error) {
      if (attempt === MAX_ATTEMPTS || !isCancelled(error)) throw error
    }
  }
}
