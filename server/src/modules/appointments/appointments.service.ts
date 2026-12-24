import {
  dayEnd,
  dayStart,
  type Appointment,
  type AppointmentRange,
  type AppointmentStatus,
  type DraftAppointment,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { Prisma } from '../../generated/prisma/client'
import { isExclusionViolation } from '../../lib/prisma-errors'

type Overlap = 'chair_busy' | 'practitioner_busy'

type ReferenceProblem =
  | 'patient_not_found'
  | 'practitioner_not_found'
  | 'practitioner_inactive'
  | 'chair_not_found'

export type AppointmentFailure = 'not_found' | Overlap | ReferenceProblem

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
}: AppointmentRange): Promise<Appointment[]> => {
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
  const problem = await checkReferences(draft)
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
    select: { practitionerId: true },
  })
  if (!current) return { ok: false, reason: 'not_found' }

  const problem = await checkReferences(draft, current.practitionerId)
  if (problem) return { ok: false, reason: problem }

  return save(() =>
    prisma.appointment.update({
      where: { id },
      data: draft,
      include: withDetails,
    }),
  )
}

// A cancelled appointment frees its time. If it is scheduled again and the time
// was taken, the database rejects it like any other overlap.
export const updateAppointmentStatus = async (
  id: number,
  status: AppointmentStatus,
): Promise<SaveAppointmentResult> => {
  if (!(await findAppointment(id))) return { ok: false, reason: 'not_found' }

  return save(() =>
    prisma.appointment.update({
      where: { id },
      data: { status },
      include: withDetails,
    }),
  )
}
