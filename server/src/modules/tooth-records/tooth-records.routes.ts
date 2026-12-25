import { Router } from 'express'
import { draftToothRecordsSchema } from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import { currentUser } from '../auth/auth.middleware'
import { createToothRecords, listToothRecords } from './tooth-records.service'

type PatientParams = { patientId: string }

const NOT_FOUND = { message: 'Paciente no encontrado' }

// Records are only added: there is no way to change or delete one. app.ts mounts
// this router under :patientId, only for practitioners.
export const toothRecordsRouter = Router({ mergeParams: true })

toothRecordsRouter.get<'/', PatientParams>('/', async (req, res) => {
  const patientId = parseId(req.params.patientId)
  const records = patientId === null ? null : await listToothRecords(patientId)
  if (!records) {
    res.status(404).json(NOT_FOUND)
    return
  }
  res.json(records)
})

toothRecordsRouter.post<'/', PatientParams>('/', async (req, res) => {
  const patientId = parseId(req.params.patientId)
  if (patientId === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const { data, errors } = parseBody(draftToothRecordsSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const records = await createToothRecords(
    patientId,
    // requirePractitioner has already checked that there is one.
    currentUser(res).practitionerId!,
    data.records,
  )
  if (!records) {
    res.status(404).json(NOT_FOUND)
    return
  }
  res.status(201).json(records)
})
