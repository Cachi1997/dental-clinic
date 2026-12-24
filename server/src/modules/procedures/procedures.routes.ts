import { Router } from 'express'
import { draftProcedureSchema } from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import {
  createProcedure,
  findProcedure,
  listProcedures,
  updateProcedure,
} from './procedures.service'

export const proceduresRouter = Router()

const NOT_FOUND = { message: 'Prestación no encontrada' }
const NAME_TAKEN = { message: 'Ya existe una prestación con ese nombre' }

proceduresRouter.get('/', async (_req, res) => {
  res.json(await listProcedures())
})

proceduresRouter.get('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  const procedure = id === null ? null : await findProcedure(id)
  if (!procedure) {
    res.status(404).json(NOT_FOUND)
    return
  }
  res.json(procedure)
})

proceduresRouter.post('/', async (req, res) => {
  const { data, errors } = parseBody(draftProcedureSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await createProcedure(data)
  if (!result.ok) {
    res.status(409).json(NAME_TAKEN)
    return
  }
  res.status(201).json(result.procedure)
})

proceduresRouter.put('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const { data, errors } = parseBody(draftProcedureSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await updateProcedure(id, data)
  if (!result.ok) {
    if (result.reason === 'not_found') res.status(404).json(NOT_FOUND)
    else res.status(409).json(NAME_TAKEN)
    return
  }
  res.json(result.procedure)
})
