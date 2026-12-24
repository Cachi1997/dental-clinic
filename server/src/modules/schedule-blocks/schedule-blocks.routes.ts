import { Router, type Response } from 'express'
import { dayRangeSchema, draftScheduleBlockSchema } from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import {
  createScheduleBlock,
  deleteScheduleBlock,
  findScheduleBlock,
  listScheduleBlocks,
  updateScheduleBlock,
  type ScheduleBlockFailure,
} from './schedule-blocks.service'

export const scheduleBlocksRouter = Router()

const NOT_FOUND = { message: 'Bloqueo no encontrado' }

const sendFailure = (res: Response, reason: ScheduleBlockFailure) => {
  switch (reason) {
    case 'not_found':
      res.status(404).json(NOT_FOUND)
      return
    case 'practitioner_not_found':
      res.status(400).json({
        errors: { practitionerId: 'El profesional elegido no existe' },
      })
      return
  }
}

// GET /api/schedule-blocks?from=2026-12-21&to=2026-12-26 returns the blocks that
// take some time of those days. Without `to`, it also returns the later ones.
scheduleBlocksRouter.get('/', async (req, res) => {
  const { data, errors } = parseBody(dayRangeSchema, req.query)
  if (!data) {
    res.status(400).json({ errors })
    return
  }
  res.json(await listScheduleBlocks(data))
})

scheduleBlocksRouter.get('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  const block = id === null ? null : await findScheduleBlock(id)
  if (!block) {
    res.status(404).json(NOT_FOUND)
    return
  }
  res.json(block)
})

scheduleBlocksRouter.post('/', async (req, res) => {
  const { data, errors } = parseBody(draftScheduleBlockSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await createScheduleBlock(data)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.status(201).json(result.block)
})

scheduleBlocksRouter.put('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const { data, errors } = parseBody(draftScheduleBlockSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await updateScheduleBlock(id, data)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.json(result.block)
})

scheduleBlocksRouter.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null || !(await deleteScheduleBlock(id))) {
    res.status(404).json(NOT_FOUND)
    return
  }
  res.sendStatus(204)
})
