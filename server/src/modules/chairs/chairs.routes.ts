import { Router } from 'express'
import { draftChairSchema } from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import {
  createChair,
  findChair,
  listChairs,
  updateChair,
} from './chairs.service'

export const chairsRouter = Router()

const NOT_FOUND = { message: 'Sillón no encontrado' }
const NUMBER_TAKEN = { message: 'Ya existe un sillón con ese número' }

chairsRouter.get('/', async (_req, res) => {
  res.json(await listChairs())
})

chairsRouter.get('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  const chair = id === null ? null : await findChair(id)
  if (!chair) {
    res.status(404).json(NOT_FOUND)
    return
  }
  res.json(chair)
})

chairsRouter.post('/', async (req, res) => {
  const { data, errors } = parseBody(draftChairSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await createChair(data)
  if (!result.ok) {
    res.status(409).json(NUMBER_TAKEN)
    return
  }
  res.status(201).json(result.chair)
})

chairsRouter.put('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const { data, errors } = parseBody(draftChairSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await updateChair(id, data)
  if (!result.ok) {
    if (result.reason === 'not_found') res.status(404).json(NOT_FOUND)
    else res.status(409).json(NUMBER_TAKEN)
    return
  }
  res.json(result.chair)
})
