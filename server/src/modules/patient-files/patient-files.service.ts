import {
  fileTypes,
  today,
  type DraftPatientFile,
  type FileType,
  type PatientFile,
} from '@dental-clinic/shared'
import type { Prisma } from '../../generated/prisma/client'
import { prisma } from '../../prisma'

const include = {
  practitioner: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.PatientFileInclude

type Row = Prisma.PatientFileGetPayload<{ include: typeof include }>

const toDate = (date: Date) => date.toISOString().slice(0, 10)

const toFileType = (type: string) => fileTypes.find((item) => item === type)!

const toPatientFile = (row: Row): PatientFile => ({
  id: row.id,
  category: row.category,
  takenOn: toDate(row.takenOn),
  description: row.description,
  name: row.name,
  type: toFileType(row.mimeType),
  size: row.sizeBytes,
  uploadedAt: row.uploadedAt.toISOString(),
  practitioner: row.practitioner,
  voided:
    row.voidedOn && row.voidReason !== null
      ? { on: toDate(row.voidedOn), reason: row.voidReason }
      : null,
})

// Null when the patient does not exist. The newest go first.
export const listPatientFiles = async (
  patientId: number,
): Promise<PatientFile[] | null> => {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    select: {
      files: { include, orderBy: [{ takenOn: 'desc' }, { id: 'desc' }] },
    },
  })
  return patient?.files.map(toPatientFile) ?? null
}

type UploadedFile = { name: string; type: FileType; content: Buffer }

// Null when the patient does not exist.
export const createPatientFile = async (
  patientId: number,
  practitionerId: number,
  { takenOn, ...draft }: DraftPatientFile,
  { name, type, content }: UploadedFile,
): Promise<PatientFile | null> => {
  if ((await prisma.patient.count({ where: { id: patientId } })) === 0) {
    return null
  }
  const row = await prisma.patientFile.create({
    data: {
      ...draft,
      takenOn: new Date(takenOn),
      patientId,
      practitionerId,
      name,
      mimeType: type,
      sizeBytes: content.length,
      content: { create: { content: new Uint8Array(content) } },
    },
    include,
  })
  return toPatientFile(row)
}

export const findPatientFile = async (
  patientId: number,
  id: number,
): Promise<PatientFile | null> => {
  const row = await prisma.patientFile.findFirst({
    where: { id, patientId },
    include,
  })
  return row && toPatientFile(row)
}

export const readPatientFile = async (id: number): Promise<Buffer> => {
  const { content } = await prisma.patientFileContent.findUniqueOrThrow({
    where: { fileId: id },
  })
  return Buffer.from(content)
}

type VoidResult =
  | { ok: true; file: PatientFile }
  | { ok: false; reason: 'not_found' | 'already_voided' }

export const voidPatientFile = async (
  patientId: number,
  id: number,
  reason: string,
): Promise<VoidResult> => {
  const { count } = await prisma.patientFile.updateMany({
    where: { id, patientId, voidedOn: null },
    data: { voidedOn: new Date(today()), voidReason: reason },
  })
  const file = await findPatientFile(patientId, id)
  if (!file) return { ok: false, reason: 'not_found' }
  return count === 0
    ? { ok: false, reason: 'already_voided' }
    : { ok: true, file }
}
