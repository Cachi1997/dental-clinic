import { Router } from 'express'
import { draftOpeningHoursSchema } from '@dental-clinic/shared'
import { parseBody } from '../../lib/validation'
import { getOpeningHours, replaceOpeningHours } from './opening-hours.service'

export const openingHoursRouter = Router()

openingHoursRouter.get('/', async (_req, res) => {
  res.json(await getOpeningHours())
})

openingHoursRouter.put('/', async (req, res) => {
  const { data, errors } = parseBody(draftOpeningHoursSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }
  res.json(await replaceOpeningHours(data))
})
