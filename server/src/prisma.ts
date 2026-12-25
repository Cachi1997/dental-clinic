import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from './generated/prisma/client'
import { AuditedPool } from './lib/audited-pool'

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL is missing. Check server/.env')
}

const adapter = new PrismaPg(
  new AuditedPool({
    connectionString,
    // Prisma takes every moment as UTC, whatever the time zone of the server is.
    options: '-c TimeZone=UTC',
  }),
  {
    // The pool is ours, but $disconnect still has to close it.
    disposeExternalPool: true,
  },
)

export const prisma = new PrismaClient({ adapter })
