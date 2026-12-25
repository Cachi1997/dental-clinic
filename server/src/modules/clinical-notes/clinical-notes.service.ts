import {
  attendedAt,
  clinicDate,
  today,
  type ClinicalNote,
  type ClinicalNoteCorrection,
  type ClinicalNoteVersion,
  type DraftClinicalNote,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { Prisma } from '../../generated/prisma/client'
import { isUniqueViolation } from '../../lib/prisma-errors'
import {
  findTreatmentPlan,
  hasInsurerPayments,
  lockTreatmentPlan,
} from '../treatment-plans/treatment-plans.service'

export type ClinicalNoteFailure =
  | 'patient_not_found'
  | 'note_not_found'
  | 'already_corrected'
  | 'item_not_available'
  | 'item_paid_by_insurer'

export type SaveClinicalNoteResult =
  { ok: true; note: ClinicalNote } | { ok: false; reason: ClinicalNoteFailure }

const withDetails = {
  practitioner: { select: { id: true, firstName: true, lastName: true } },
  treatmentPlanItem: {
    select: {
      id: true,
      treatmentPlanId: true,
      procedure: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.ClinicalNoteInclude

type NoteRow = Prisma.ClinicalNoteGetPayload<{ include: typeof withDetails }>

const toVersion = (row: NoteRow): ClinicalNoteVersion => ({
  id: row.id,
  description: row.description,
  toothCode: row.toothCode,
  instructions: row.instructions,
  recordedAt: row.recordedAt.toISOString(),
  practitioner: row.practitioner,
  treatmentPlanItem: row.treatmentPlanItem,
  correctionReason: row.correctionReason,
})

// Null when the patient does not exist. The last attention goes first.
export const listClinicalNotes = async (
  patientId: number,
  client: Prisma.TransactionClient = prisma,
): Promise<ClinicalNote[] | null> => {
  const patient = await client.patient.findUnique({
    where: { id: patientId },
    select: { clinicalNotes: { include: withDetails } },
  })
  if (!patient) return null

  const rows = new Map(patient.clinicalNotes.map((row) => [row.id, row]))
  const corrected = new Set(
    patient.clinicalNotes.map(({ correctsId }) => correctsId),
  )
  return patient.clinicalNotes
    .filter(({ id }) => !corrected.has(id))
    .map((row) => {
      const previous = []
      let older = rows.get(row.correctsId ?? 0)
      while (older) {
        previous.push(toVersion(older))
        older = rows.get(older.correctsId ?? 0)
      }
      return { ...toVersion(row), previous }
    })
    .sort(
      (a, b) =>
        attendedAt(b).localeCompare(attendedAt(a)) || (b.id > a.id ? 1 : -1),
    )
}

// To undo everything that a transaction did, with the reason for it.
class Rejection extends Error {
  constructor(readonly reason: ClinicalNoteFailure) {
    super(reason)
  }
}

const inTransaction = async (
  write: (tx: Prisma.TransactionClient) => Promise<ClinicalNote>,
): Promise<SaveClinicalNoteResult> => {
  try {
    return { ok: true, note: await prisma.$transaction(write) }
  } catch (error) {
    if (error instanceof Rejection) return { ok: false, reason: error.reason }
    throw error
  }
}

// Marks the item of a plan as done. The plan is completed with the last one.
const performItem = async (
  tx: Prisma.TransactionClient,
  itemId: number,
  patientId: number,
  day: string,
) => {
  const item = await tx.treatmentPlanItem.findUnique({
    where: { id: itemId },
    select: { treatmentPlanId: true },
  })
  if (!item) throw new Rejection('item_not_available')
  const { treatmentPlanId } = item

  await lockTreatmentPlan(tx, treatmentPlanId)
  const plan = (await findTreatmentPlan(treatmentPlanId, tx))!
  const pending = plan.items.filter(({ performedOn }) => performedOn === null)
  const isAvailable =
    plan.patient.id === patientId &&
    plan.status === 'APPROVED' &&
    pending.some(({ id }) => id === itemId)
  if (!isAvailable) throw new Rejection('item_not_available')

  await tx.treatmentPlanItem.update({
    where: { id: itemId },
    data: { performedOn: new Date(day) },
  })
  if (pending.length === 1) {
    await tx.treatmentPlan.update({
      where: { id: treatmentPlanId },
      data: { status: 'COMPLETED', completedOn: new Date(today()) },
    })
  }
}

// When a correction says that it was not that item.
const undoItem = async (
  tx: Prisma.TransactionClient,
  { id, treatmentPlanId }: { id: number; treatmentPlanId: number },
) => {
  await lockTreatmentPlan(tx, treatmentPlanId)
  if (await hasInsurerPayments(tx, { id })) {
    throw new Rejection('item_paid_by_insurer')
  }
  await tx.treatmentPlanItem.update({
    where: { id },
    data: { performedOn: null },
  })
  await tx.treatmentPlan.updateMany({
    where: { id: treatmentPlanId, status: 'COMPLETED' },
    data: { status: 'APPROVED', completedOn: null },
  })
}

const findCurrent = async (
  tx: Prisma.TransactionClient,
  patientId: number,
  id: number,
) => {
  const notes = await listClinicalNotes(patientId, tx)
  if (!notes) throw new Rejection('patient_not_found')
  const note = notes.find((item) => item.id === id)
  if (note) return note
  const isOld = notes.some(({ previous }) =>
    previous.some((item) => item.id === id),
  )
  throw new Rejection(isOld ? 'already_corrected' : 'note_not_found')
}

export const createClinicalNote = (
  patientId: number,
  practitionerId: number,
  draft: DraftClinicalNote,
) =>
  inTransaction(async (tx) => {
    if ((await tx.patient.count({ where: { id: patientId } })) === 0) {
      throw new Rejection('patient_not_found')
    }
    if (draft.treatmentPlanItemId !== null) {
      await performItem(tx, draft.treatmentPlanItemId, patientId, today())
    }
    const { id } = await tx.clinicalNote.create({
      data: { ...draft, patientId, practitionerId },
    })
    return findCurrent(tx, patientId, id)
  })

export const correctClinicalNote = async (
  patientId: number,
  correctsId: number,
  practitionerId: number,
  correction: ClinicalNoteCorrection,
): Promise<SaveClinicalNoteResult> => {
  try {
    return await inTransaction(async (tx) => {
      const old = await findCurrent(tx, patientId, correctsId)
      const itemId = correction.treatmentPlanItemId
      if (itemId !== (old.treatmentPlanItem?.id ?? null)) {
        if (old.treatmentPlanItem) await undoItem(tx, old.treatmentPlanItem)
        if (itemId !== null) {
          const day = clinicDate(attendedAt(old))
          await performItem(tx, itemId, patientId, day)
        }
      }
      const { id } = await tx.clinicalNote.create({
        data: { ...correction, patientId, practitionerId, correctsId },
      })
      return findCurrent(tx, patientId, id)
    })
  } catch (error) {
    // Two corrections of the same note at the same time.
    if (isUniqueViolation(error)) {
      return { ok: false, reason: 'already_corrected' }
    }
    throw error
  }
}
