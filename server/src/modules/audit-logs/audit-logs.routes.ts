import { Router } from 'express'
import { z } from 'zod'
import { auditTableSchema } from '@dental-clinic/shared'
import { listAuditLogs } from './audit-logs.service'

// Nobody writes here: the triggers of the database do. app.ts lets only
// practitioners in.
export const auditLogsRouter = Router()

const idParam = z.coerce.number().int().positive().max(2147483647).optional()

const filtersSchema = z.object({
  table: auditTableSchema.optional(),
  recordId: idParam,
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
