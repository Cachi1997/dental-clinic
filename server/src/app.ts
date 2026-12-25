import express, { type ErrorRequestHandler } from 'express'
import cors from 'cors'
import { prisma } from './prisma'
import { appointmentsRouter } from './modules/appointments/appointments.routes'
import { auditLogsRouter } from './modules/audit-logs/audit-logs.routes'
import {
  requirePractitioner,
  requireUser,
} from './modules/auth/auth.middleware'
import { authRouter } from './modules/auth/auth.routes'
import { chairsRouter } from './modules/chairs/chairs.routes'
import { clinicalNotesRouter } from './modules/clinical-notes/clinical-notes.routes'
import { exportsRouter } from './modules/exports/exports.routes'
import {
  insurerClaimsRouter,
  insurerPaymentsRouter,
} from './modules/insurer-payments/insurer-payments.routes'
import { insurersRouter } from './modules/insurers/insurers.routes'
import { plansRouter } from './modules/insurance-plans/insurance-plans.routes'
import { openingProfilesRouter } from './modules/opening-profiles/opening-profiles.routes'
import { patientFilesRouter } from './modules/patient-files/patient-files.routes'
import { patientsRouter } from './modules/patients/patients.routes'
import { paymentsRouter } from './modules/payments/payments.routes'
import { practitionersRouter } from './modules/practitioners/practitioners.routes'
import { proceduresRouter } from './modules/procedures/procedures.routes'
import { reportsRouter } from './modules/reports/reports.routes'
import { scheduleBlocksRouter } from './modules/schedule-blocks/schedule-blocks.routes'
import { toothRecordsRouter } from './modules/tooth-records/tooth-records.routes'
import { treatmentPlansRouter } from './modules/treatment-plans/treatment-plans.routes'
import { usersRouter } from './modules/users/users.routes'

export const app = express()

app.use(cors())
app.use(express.json())

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`
    res.json({ status: 'ok', database: 'ok' })
  } catch (error) {
    console.error(error)
    res.status(503).json({ status: 'error', database: 'unreachable' })
  }
})

app.use('/api/auth', authRouter)

// Every route after this one needs a user.
app.use('/api', requireUser)

app.use('/api/audit-logs', requirePractitioner, auditLogsRouter)
app.use('/api/exports', requirePractitioner, exportsRouter)
app.use('/api/reports', requirePractitioner, reportsRouter)
app.use('/api/users', requirePractitioner, usersRouter)
app.use('/api/insurers', insurersRouter)
app.use('/api/insurers/:insurerId/plans', plansRouter)
app.use('/api/insurers/:insurerId/claims', insurerClaimsRouter)
app.use('/api/insurers/:insurerId/payments', insurerPaymentsRouter)
app.use('/api/patients', patientsRouter)
app.use(
  '/api/patients/:patientId/clinical-notes',
  requirePractitioner,
  clinicalNotesRouter,
)
app.use(
  '/api/patients/:patientId/tooth-records',
  requirePractitioner,
  toothRecordsRouter,
)
app.use(
  '/api/patients/:patientId/files',
  requirePractitioner,
  patientFilesRouter,
)
app.use('/api/practitioners', practitionersRouter)
app.use('/api/chairs', chairsRouter)
app.use('/api/appointments', appointmentsRouter)
app.use('/api/opening-profiles', openingProfilesRouter)
app.use('/api/procedures', proceduresRouter)
app.use('/api/schedule-blocks', scheduleBlocksRouter)
app.use('/api/treatment-plans', treatmentPlansRouter)
app.use('/api/treatment-plans/:treatmentPlanId/payments', paymentsRouter)

// Must come after every route: only unmatched requests reach it.
app.use((_req, res) => {
  res.status(404).json({ message: 'Route not found' })
})

const isJsonParseError = (error: unknown) =>
  error instanceof SyntaxError &&
  'type' in error &&
  error.type === 'entity.parse.failed'

// Express recognizes an error handler by its four parameters.
const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (isJsonParseError(error)) {
    res.status(400).json({ message: 'Request body is not valid JSON' })
    return
  }

  console.error(error)
  res.status(500).json({ message: 'Internal server error' })
}

app.use(errorHandler)
