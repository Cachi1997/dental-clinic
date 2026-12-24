import {
  dayEnd,
  dayStart,
  type Appointment,
  type AppointmentStatus,
  type DayRange,
  type DraftAppointment,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { Prisma } from '../../generated/prisma/client'
import { isExclusionViolation } from '../../lib/prisma-errors'
import { findBlockOwner } from '../schedule-blocks/schedule-blocks.service'

type Overlap = 'chair_busy' | 'practitioner_busy'

type Blocked = 'clinic_blocked' | 'practitioner_blocked'

type ReferenceProblem =
  | 'patient_not_found'
  | 'practitioner_not_found'
  | 'practitioner_inactive'
  | 'chair_not_found'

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
})

// An appointment can only be given to an active practitioner. One that already
// has a practitioner keeps it even after the practitioner is deactivated.
const checkReferences = async (
  draft: DraftAppointment,
  currentPractitionerId?: number,
): Promise<ReferenceProblem | null> => {
  const [patient, practitioner, chair] = await Promise.all([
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
  ])

  if (!patient) return 'patient_not_found'
  if (!practitioner) return 'practitioner_not_found'
  if (!practitioner.isActive && practitioner.id !== currentPractitionerId) {
    return 'practitioner_inactive'
  }
  if (!chair) return 'chair_not_found'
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
    return { ok: true, appointment: toAppointment(await write()) }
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
  const problem = (await checkReferences(draft)) ?? (await checkBlocks(draft))
  if (problem) return { ok: false, reason: problem }

  return save(() =>
    prisma.appointment.create({ data: draft, include: withDetails }),
  )
}

export const updateAppointment = async (
  id: number,
  draft: DraftAppointment,
): Promise<SaveAppointmentResult> => {
  const current = await prisma.appointment.findUnique({
    where: { id },
    select: { practitionerId: true, startsAt: true, endsAt: true },
  })
  if (!current) return { ok: false, reason: 'not_found' }

  // One that was there before the block can still be corrected without moving
  // it. A new time or practitioner has to be free.
  const moves =
    draft.practitionerId !== current.practitionerId ||
    draft.startsAt !== current.startsAt.toISOString() ||
    draft.endsAt !== current.endsAt.toISOString()

  const problem =
    (await checkReferences(draft, current.practitionerId)) ??
    (moves ? await checkBlocks(draft) : null)
  if (problem) return { ok: false, reason: problem }

  return save(() =>
    prisma.appointment.update({
      where: { id },
      data: draft,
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
