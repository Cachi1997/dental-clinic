import { afterAll, beforeEach } from 'vitest'

import { existsSync } from 'node:fs'
import { TEST_TOKEN } from './request'

if (existsSync('.env.test')) process.loadEnvFile('.env.test')

// Every test truncates the database, so refuse to run against anything that
// is not a test database. This keeps the development data safe.
const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error('DATABASE_URL is missing. Create server/.env.test')
}

const databaseName = new URL(databaseUrl).pathname.slice(1)
if (!databaseName.endsWith('_test')) {
  throw new Error(
    `Tests must run against a test database, but DATABASE_URL points to "${databaseName}"`,
  )
}

const { prisma } = await import('../prisma')
const { hashToken } = await import('../modules/auth/sessions')

const HOUR = 60 * 60 * 1000

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    `TRUNCATE audit_logs, clinical_notes, tooth_records, patient_file_contents, patient_files, sessions, users, insurer_payment_items, insurer_payments, payments, treatment_plan_items, treatment_plans, coverages, appointment_procedures, appointments, patients, insurance_plans, insurers, practitioners, chairs, opening_profiles, opening_ranges, schedule_blocks, procedures RESTART IDENTITY CASCADE`,
  )
  await prisma.user.create({
    data: {
      username: 'recepcion',
      passwordHash: 'nobody logs in with this',
      role: 'RECEPTIONIST',
      firstName: 'Carla',
      lastName: 'Núñez',
      sessions: {
        create: {
          tokenHash: hashToken(TEST_TOKEN),
          expiresAt: new Date(Date.now() + HOUR),
        },
      },
    },
  })
})

afterAll(async () => {
  await prisma.$disconnect()
})
