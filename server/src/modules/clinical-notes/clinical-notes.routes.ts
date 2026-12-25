import { Router, type Response } from 'express'
import {
  clinicalNoteCorrectionSchema,
  draftClinicalNoteSchema,
} from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import { currentUser } from '../auth/auth.middleware'
import {
  correctClinicalNote,
  createClinicalNote,
  listClinicalNotes,
  type ClinicalNoteFailure,
} from './clinical-notes.service'

type PatientParams = { patientId: string }

// Notes are only added: there is no way to change or delete one. app.ts mounts
// this router under :patientId, only for practitioners.
export const clinicalNotesRouter = Router({ mergeParams: true })

const sendFailure = (res: Response, reason: ClinicalNoteFailure) => {
  switch (reason) {
    case 'patient_not_found':
      res.status(404).json({ message: 'Paciente no encontrado' })
      return
    case 'note_not_found':
      res.status(404).json({ message: 'Atención no encontrada' })
      return
    case 'already_corrected':
      res.status(409).json({
        message: 'Alguien ya corrigió esta atención. Revisá cómo quedó',
      })
      return
    case 'item_paid_by_insurer':
      res.status(400).json({
        errors: {
          treatmentPlanItemId:
            'La obra social ya respondió por la prestación anterior. Anulá primero ese pago',
        },
      })
      return
    case 'item_not_available':
      res.status(400).json({
        errors: {
          treatmentPlanItemId: 'Esa prestación ya no está pendiente',
        },
      })
      return
  }
}

// requirePractitioner has already checked the role, and the database that a
// practitioner has this id.
const authorId = (res: Response) => currentUser(res).practitionerId!

clinicalNotesRouter.get<'/', PatientParams>('/', async (req, res) => {
  const patientId = parseId(req.params.patientId)
  const notes = patientId === null ? null : await listClinicalNotes(patientId)
  if (!notes) {
    sendFailure(res, 'patient_not_found')
    return
  }
  res.json(notes)
})

clinicalNotesRouter.post<'/', PatientParams>('/', async (req, res) => {
  const patientId = parseId(req.params.patientId)
  if (patientId === null) {
    sendFailure(res, 'patient_not_found')
    return
  }

  const { data, errors } = parseBody(draftClinicalNoteSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await createClinicalNote(patientId, authorId(res), data)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.status(201).json(result.note)
})

clinicalNotesRouter.post<'/:id/corrections', PatientParams & { id: string }>(
  '/:id/corrections',
  async (req, res) => {
    const patientId = parseId(req.params.patientId)
    const id = parseId(req.params.id)
    if (patientId === null || id === null) {
      sendFailure(res, 'note_not_found')
      return
    }

    const { data, errors } = parseBody(clinicalNoteCorrectionSchema, req.body)
    if (!data) {
      res.status(400).json({ errors })
      return
    }

    const result = await correctClinicalNote(patientId, id, authorId(res), data)
    if (!result.ok) {
      sendFailure(res, result.reason)
      return
    }
    res.status(201).json(result.note)
  },
)
