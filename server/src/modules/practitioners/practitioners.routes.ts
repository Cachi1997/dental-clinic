import { Router } from 'express'
import { draftPractitionerSchema } from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import {
  createPractitioner,
  findPractitioner,
  listPractitioners,
  updatePractitioner,
} from './practitioners.service'

export const practitionersRouter = Router()

const NOT_FOUND = { message: 'Profesional no encontrado' }
const DOCUMENT_TAKEN = { message: 'Ya existe un profesional con ese documento' }

// GET /api/practitioners?active=true returns only active practitioners, the
// ones who can be given appointments.
practitionersRouter.get('/', async (req, res) => {
  const activeOnly = req.query.active === 'true'
  res.json(await listPractitioners({ activeOnly }))
})

practitionersRouter.get('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  const practitioner = id === null ? null : await findPractitioner(id)
  if (!practitioner) {
    res.status(404).json(NOT_FOUND)
    return
  }
  res.json(practitioner)
})

practitionersRouter.post('/', async (req, res) => {
  const { data, errors } = parseBody(draftPractitionerSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await createPractitioner(data)
  if (!result.ok) {
    res.status(409).json(DOCUMENT_TAKEN)
    return
  }
  res.status(201).json(result.practitioner)
})

practitionersRouter.put('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const { data, errors } = parseBody(draftPractitionerSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await updatePractitioner(id, data)
  if (!result.ok) {
    if (result.reason === 'not_found') res.status(404).json(NOT_FOUND)
    else res.status(409).json(DOCUMENT_TAKEN)
    return
  }
  res.json(result.practitioner)
})
