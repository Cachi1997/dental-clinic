import { Router, type Response } from 'express'
import { z } from 'zod'
import { dateSchema, draftPatientSchema } from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import { findPatientCoverages } from '../insurance-plans/coverages.service'
import { listFrequentAbsences } from './absences.service'
import { listOverduePatients } from './overdue-patients.service'
import {
  createPatient,
  findPatient,
  listPatients,
  updatePatient,
  type CreatePatientResult,
} from './patients.service'

export const patientsRouter = Router()

const NOT_FOUND = { message: 'Paciente no encontrado' }

const pageSchema = z.coerce.number().int().positive().max(1_000_000).optional()

const listQuerySchema = z.object({
  search: z.string().optional(),
  page: pageSchema,
})

const absencesQuerySchema = z.object({ from: dateSchema })

const overdueQuerySchema = z.object({
  months: z.coerce.number().int().positive().max(120),
  page: pageSchema,
})

type Failure = Exclude<CreatePatientResult, { ok: true }>['reason']

// Plan problems are reported on the insurancePlanId field, so the form can show
// them under the plan selector.
const sendFailure = (res: Response, reason: Failure | 'not_found') => {
  switch (reason) {
    case 'not_found':
      res.status(404).json(NOT_FOUND)
      return
    case 'document_taken':
      res
        .status(409)
        .json({ message: 'Ya existe un paciente con ese documento' })
      return
    case 'plan_not_found':
      res
        .status(400)
        .json({ errors: { insurancePlanId: 'El plan elegido no existe' } })
      return
    case 'plan_inactive':
      res
        .status(400)
        .json({ errors: { insurancePlanId: 'El plan elegido no está activo' } })
      return
  }
}

// GET /api/patients?search=ana%20perez&page=2 filters by name or document number.
patientsRouter.get('/', async (req, res) => {
  const { data } = listQuerySchema.safeParse(req.query)
  if (!data) {
    res.status(400).json({ message: 'La búsqueda no es válida' })
    return
  }
  res.json(await listPatients(data.search, data.page))
})

// GET /api/patients/absences?from=2026-01-01 returns the patients who miss their
// appointments often since that day. It has to come before /:id.
patientsRouter.get('/absences', async (req, res) => {
  const { data, errors } = parseBody(absencesQuerySchema, req.query)
  if (!data) {
    res.status(400).json({ errors })
    return
  }
  res.json(await listFrequentAbsences(data.from))
})

// GET /api/patients/overdue?months=6&page=2 returns the patients who have not come
// for that long.
patientsRouter.get('/overdue', async (req, res) => {
  const { data, errors } = parseBody(overdueQuerySchema, req.query)
  if (!data) {
    res.status(400).json({ errors })
    return
  }
  res.json(await listOverduePatients(data.months, data.page))
})

patientsRouter.get('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  const patient = id === null ? null : await findPatient(id)
  if (!patient) {
    res.status(404).json(NOT_FOUND)
    return
  }
  res.json(patient)
})

patientsRouter.post('/', async (req, res) => {
  const { data, errors } = parseBody(draftPatientSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await createPatient(data)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.status(201).json(result.patient)
})

patientsRouter.put('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const { data, errors } = parseBody(draftPatientSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await updatePatient(id, data)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.json(result.patient)
})

patientsRouter.get('/:id/coverages', async (req, res) => {
  const id = parseId(req.params.id)
  const coverages = id === null ? null : await findPatientCoverages(id)
  if (!coverages) {
    res.status(404).json(NOT_FOUND)
    return
  }
  res.json(coverages)
})
