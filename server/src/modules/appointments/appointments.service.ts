import {
  dayEnd,
  dayStart,
  type Appointment,
  type AppointmentStatus,
  type DayRange,
  type DraftAppointment,
} from '@dental-clinic/shared'
import { readInBatches } from '../../lib/batches'
import { prisma } from '../../prisma'
import type { Prisma } from '../../generated/prisma/client'
import { isExclusionViolation, retryIfCancelled } from '../../lib/prisma-errors'
import { findBlockOwner } from '../schedule-blocks/schedule-blocks.service'

type Overlap = 'chair_busy' | 'practitioner_busy'

type Blocked = 'clinic_blocked' | 'practitioner_blocked'

type ReferenceProblem =
  | 'patient_not_found'
  | 'practitioner_not_found'
  | 'practitioner_inactive'
  | 'chair_not_found'
  | 'procedure_not_found'
  | 'procedure_inactive'

export type AppointmentFailure =
  'not_found' | Overlap | Blocked | ReferenceProblem

export type SaveAppointmentResult =
  | { ok: true; appointment: Appointment }
  | { ok: false; reason: AppointmentFailure }

const withDetails = {
  patient: {
    select: { id: true, firstName: true, lastName: true, phone: true },
  },
  practitioner: { select: { id: true, firstName: true, lastName: true } },
  chair: { select: { id: true, number: true } },
  procedures: {
    select: { quantity: true, procedure: { select: { id: true, name: true } } },
    orderBy: { procedure: { name: 'asc' } },
  },
} satisfies Prisma.AppointmentInclude

const isCancelled = (status: AppointmentStatus) =>
  status === 'CANCELLED_BY_PATIENT' || status === 'CANCELLED_BY_OFFICE'

type AppointmentRow = Prisma.AppointmentGetPayload<{
  include: typeof withDetails
}>

const toAppointment = (row: AppointmentRow): Appointment => ({
  id: row.id,
  startsAt: row.startsAt.toISOString(),
  endsAt: row.endsAt.toISOString(),
  status: row.status,
  patient: row.patient,
  practitioner: row.practitioner,
  chair: row.chair,
  procedures: row.procedures,
})

// An appointment can only be given to an active practitioner, for active
// procedures. One that already has them keeps them after they are deactivated.
const checkReferences = async (
  draft: DraftAppointment,
  current?: { practitionerId: number; procedures: { procedureId: number }[] },
): Promise<ReferenceProblem | null> => {
  const procedureIds = draft.procedures.map(({ procedureId }) => procedureId)
  const [patient, practitioner, chair, procedures] = await Promise.all([
    prisma.patient.findUnique({
      where: { id: draft.patientId },
      select: { id: true },
    }),
    prisma.practitioner.findUnique({
      where: { id: draft.practitionerId },
      select: { id: true, isActive: true },
    }),
    prisma.chair.findUnique({
      where: { id: draft.chairId },
      select: { id: true },
    }),
    prisma.procedure.findMany({
      where: { id: { in: procedureIds } },
      select: { id: true, isActive: true },
    }),
  ])

  if (!patient) return 'patient_not_found'
  if (!practitioner) return 'practitioner_not_found'
  if (!practitioner.isActive && practitioner.id !== current?.practitionerId) {
    return 'practitioner_inactive'
  }
  if (!chair) return 'chair_not_found'
  if (procedures.length < procedureIds.length) return 'procedure_not_found'

  const kept = current?.procedures.map(({ procedureId }) => procedureId) ?? []
  if (procedures.some(({ id, isActive }) => !isActive && !kept.includes(id))) {
    return 'procedure_inactive'
  }
  return null
}

// A block can be saved right after this check. That is fine: it is the same as
// blocking a time that already has appointments, and the reception sees them.
const checkBlocks = async (
  slot: Parameters<typeof findBlockOwner>[0],
): Promise<Blocked | null> => {
  const owner = await findBlockOwner(slot)
  return owner && `${owner}_blocked`
}

// Overlaps are not looked up before writing: only the database can reject two
// requests that arrive at the same time.
const save = async (
  write: () => Promise<AppointmentRow>,
): Promise<SaveAppointmentResult> => {
  try {
    return {
      ok: true,
      appointment: toAppointment(await retryIfCancelled(write)),
    }
  } catch (error) {
    if (isExclusionViolation(error, 'appointments_chair_overlap_excl')) {
      return { ok: false, reason: 'chair_busy' }
    }
    if (isExclusionViolation(error, 'appointments_practitioner_overlap_excl')) {
      return { ok: false, reason: 'practitioner_busy' }
    }
    throw error
  }
}

export const listAppointments = async ({
  from,
  to,
}: DayRange): Promise<Appointment[]> => {
  const rows = await prisma.appointment.findMany({
    where: {
      startsAt: { gte: dayStart(from), ...(to && { lt: dayEnd(to) }) },
    },
    orderBy: [{ startsAt: 'asc' }, { chair: { number: 'asc' } }],
    include: withDetails,
  })
  return rows.map(toAppointment)
}

// With the cancelled ones, from the first day of the clinic.
export const listAllAppointments = async (): Promise<Appointment[]> => {
  const rows = await readInBatches((after, take) =>
    prisma.appointment.findMany({
      where: { id: { gt: after } },
      orderBy: { id: 'asc' },
      take,
      include: withDetails,
    }),
  )
  return rows
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
    .map(toAppointment)
}

export const findAppointment = async (
  id: number,
): Promise<Appointment | null> => {
  const row = await prisma.appointment.findUnique({
    where: { id },
    include: withDetails,
  })
  return row ? toAppointment(row) : null
}

export const createAppointment = async (
  draft: DraftAppointment,
): Promise<SaveAppointmentResult> => {
  const { procedures, ...data } = draft
  const problem = (await checkReferences(draft)) ?? (await checkBlocks(draft))
  if (problem) return { ok: false, reason: problem }

  return save(() =>
    prisma.appointment.create({
      data: { ...data, procedures: { create: procedures } },
      include: withDetails,
    }),
  )
}

export const updateAppointment = async (
  id: number,
  draft: DraftAppointment,
): Promise<SaveAppointmentResult> => {
  const current = await prisma.appointment.findUnique({
    where: { id },
    select: {
      practitionerId: true,
      startsAt: true,
      endsAt: true,
      procedures: { select: { procedureId: true } },
    },
  })
  if (!current) return { ok: false, reason: 'not_found' }

  // One that was there before the block can still be corrected without moving
  // it. A new time or practitioner has to be free.
  const moves =
    draft.practitionerId !== current.practitionerId ||
    draft.startsAt !== current.startsAt.toISOString() ||
    draft.endsAt !== current.endsAt.toISOString()

  const problem =
    (await checkReferences(draft, current)) ??
    (moves ? await checkBlocks(draft) : null)
  if (problem) return { ok: false, reason: problem }

  // Prisma does it all in one transaction: if the new time is taken, the
  // appointment also keeps its procedures.
  const { procedures, ...data } = draft
  return save(() =>
    prisma.appointment.update({
      where: { id },
      data: {
        ...data,
        procedures: {
          deleteMany: {
            procedureId: { notIn: procedures.map((item) => item.procedureId) },
          },
          // Not deleting the ones that stay keeps the history of changes clear.
          upsert: procedures.map((item) => ({
            where: {
              appointmentId_procedureId: {
                appointmentId: id,
                procedureId: item.procedureId,
              },
            },
            create: item,
            update: item,
          })),
        },
      },
      include: withDetails,
    }),
  )
}

// A cancelled appointment frees its time. Using it again is like a new one: the
// time cannot be blocked, and the database rejects it if it overlaps another.
export const updateAppointmentStatus = async (
  id: number,
  status: AppointmentStatus,
): Promise<SaveAppointmentResult> => {
  const current = await prisma.appointment.findUnique({ where: { id } })
  if (!current) return { ok: false, reason: 'not_found' }

  if (isCancelled(current.status) && !isCancelled(status)) {
    const problem = await checkBlocks(current)
    if (problem) return { ok: false, reason: problem }
  }

  return save(() =>
    prisma.appointment.update({
      where: { id },
      data: { status },
      include: withDetails,
    }),
  )
}
