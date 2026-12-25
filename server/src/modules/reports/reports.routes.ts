import { Router } from 'express'
import { z } from 'zod'
import { monthSchema } from '@dental-clinic/shared'
import { parseBody } from '../../lib/validation'
import { getMonthlyReport, listDebts } from './reports.service'

// app.ts lets only practitioners in.
export const reportsRouter = Router()

const monthQuerySchema = z.object({ month: monthSchema })

// GET /api/reports/monthly?month=2026-12
reportsRouter.get('/monthly', async (req, res) => {
  const { data, errors } = parseBody(monthQuerySchema, req.query)
  if (!data) {
    res.status(400).json({ errors })
    return
  }
  res.json(await getMonthlyReport(data.month))
})

reportsRouter.get('/debts', async (_req, res) => {
  res.json(await listDebts())
})
