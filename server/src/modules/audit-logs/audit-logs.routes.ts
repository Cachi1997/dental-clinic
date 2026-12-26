import { Router } from 'express'
import { z } from 'zod'
import { auditActionSchema, auditTableSchema } from '@dental-clinic/shared'
import { listAuditLogs } from './audit-logs.service'

// Only for reading: the triggers of the database write the changes, and the
// exports write themselves. app.ts lets only
// practitioners in.
export const auditLogsRouter = Router()

const idParam = z.coerce.number().int().positive().max(2147483647).optional()

const filtersSchema = z.object({
  table: auditTableSchema.optional(),
  recordId: idParam,
  action: auditActionSchema.optional(),
  before: idParam,
})

auditLogsRouter.get('/', async (req, res) => {
  const { data } = filtersSchema.safeParse(req.query)
  if (!data) {
    res.status(400).json({ message: 'El filtro no es válido' })
    return
  }
  res.json(await listAuditLogs(data))
})
