import { Router } from 'express'
import {
  draftPatientFileSchema,
  fileMessages,
  voidPatientFileSchema,
} from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import { currentUser } from '../auth/auth.middleware'
import { detectFileType } from './file-type'
import {
  createPatientFile,
  findPatientFile,
  listPatientFiles,
  readPatientFile,
  voidPatientFile,
} from './patient-files.service'
import { uploadFile } from './upload'

type PatientParams = { patientId: string }
type FileParams = PatientParams & { id: string }

const PATIENT_NOT_FOUND = { message: 'Paciente no encontrado' }
const FILE_NOT_FOUND = { message: 'Archivo no encontrado' }

const MAX_NAME_LENGTH = 200

// Control characters are not part of any real name, and the database rejects
// some of them.
const cleanName = (name: string) =>
  name.replace(/\p{Cc}/gu, '').slice(-MAX_NAME_LENGTH)

// A header only takes ASCII, so the name goes encoded.
const inlineAs = (name: string) =>
  `inline; filename*=UTF-8''${encodeURIComponent(name).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  )}`

// app.ts mounts this router under :patientId, only for practitioners.
export const patientFilesRouter = Router({ mergeParams: true })

patientFilesRouter.get<'/', PatientParams>('/', async (req, res) => {
  const patientId = parseId(req.params.patientId)
  const files = patientId === null ? null : await listPatientFiles(patientId)
  if (!files) {
    res.status(404).json(PATIENT_NOT_FOUND)
    return
  }
  res.json(files)
})

patientFilesRouter.post<'/', PatientParams>(
  '/',
  uploadFile,
  async (req, res) => {
    const patientId = parseId(req.params.patientId)
    if (patientId === null) {
      res.status(404).json(PATIENT_NOT_FOUND)
      return
    }

    const { data, errors } = parseBody(draftPatientFileSchema, req.body ?? {})
    const content = req.file?.buffer
    const type = content && detectFileType(content)
    if (!data || !req.file || !content || !type) {
      const fileError = !content
        ? fileMessages.missing
        : content.length === 0
          ? fileMessages.empty
          : fileMessages.wrongType
      res
        .status(400)
        .json({ errors: { ...errors, ...(!type && { file: fileError }) } })
      return
    }

    const file = await createPatientFile(
      patientId,
      // requirePractitioner has already checked that there is one.
      currentUser(res).practitionerId!,
      data,
      { name: cleanName(req.file.originalname), type, content },
    )
    if (!file) {
      res.status(404).json(PATIENT_NOT_FOUND)
      return
    }
    res.status(201).json(file)
  },
)

patientFilesRouter.get<'/:id/content', FileParams>(
  '/:id/content',
  async (req, res) => {
    const patientId = parseId(req.params.patientId)
    const id = parseId(req.params.id)
    const file =
      patientId === null || id === null
        ? null
        : await findPatientFile(patientId, id)
    if (!file) {
      res.status(404).json(FILE_NOT_FOUND)
      return
    }

    res.set({
      'Content-Type': file.type,
      'Content-Disposition': inlineAs(file.name),
      // The browser must not guess another type.
      'X-Content-Type-Options': 'nosniff',
      // It can keep a copy, but has to ask every time if it can use it. After
      // logging out the answer is 401, so the next person cannot see it.
      'Cache-Control': 'private, no-cache',
      // The content never changes, so this says which one it is.
      ETag: `"${file.id}-${Date.parse(file.uploadedAt)}"`,
    })
    // The copy of the browser is this one: nothing to read or send.
    if (req.fresh) {
      res.status(304).end()
      return
    }
    res.send(await readPatientFile(file.id))
  },
)

patientFilesRouter.put<'/:id/void', FileParams>(
  '/:id/void',
  async (req, res) => {
    const patientId = parseId(req.params.patientId)
    const id = parseId(req.params.id)
    if (patientId === null || id === null) {
      res.status(404).json(FILE_NOT_FOUND)
      return
    }

    const { data, errors } = parseBody(voidPatientFileSchema, req.body)
    if (!data) {
      res.status(400).json({ errors })
      return
    }

    const result = await voidPatientFile(patientId, id, data.reason)
    if (!result.ok) {
      if (result.reason === 'not_found') {
        res.status(404).json(FILE_NOT_FOUND)
      } else {
        res.status(409).json({ message: 'El archivo ya estaba anulado' })
      }
      return
    }
    res.json(result.file)
  },
)
