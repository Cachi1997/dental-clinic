import { randomUUID } from 'node:crypto'
import {
  dayEnd,
  dayStart,
  repeatedTimes,
  today,
  type DayRange,
  type DraftScheduleBlock,
  type NewScheduleBlock,
  type ScheduleBlock,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { Prisma } from '../../generated/prisma/client'

export type ScheduleBlockFailure = 'not_found' | 'practitioner_not_found'

export type CreateScheduleBlocksResult =
  | { ok: true; blocks: ScheduleBlock[] }
  | { ok: false; reason: ScheduleBlockFailure }

export type SaveScheduleBlockResult =
  | { ok: true; block: ScheduleBlock }
  | { ok: false; reason: ScheduleBlockFailure }

const withPractitioner = {
  practitioner: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.ScheduleBlockInclude

type ScheduleBlockRow = Prisma.ScheduleBlockGetPayload<{
  include: typeof withPractitioner
}>

const toScheduleBlock = (row: ScheduleBlockRow): ScheduleBlock => ({
  id: row.id,
  startsAt: row.startsAt.toISOString(),
  endsAt: row.endsAt.toISOString(),
  reason: row.reason,
  seriesId: row.seriesId,
  practitioner: row.practitioner,
})

const practitionerExists = async (id: number | null) =>
  id === null ||
  (await prisma.practitioner.findUnique({
    where: { id },
    select: { id: true },
  })) !== null

// The blocks that take some time of those days, also when they started before.
export const listScheduleBlocks = async ({
  from,
  to,
}: DayRange): Promise<ScheduleBlock[]> => {
  const rows = await prisma.scheduleBlock.findMany({
    where: {
      endsAt: { gt: dayStart(from) },
      ...(to && { startsAt: { lt: dayEnd(to) } }),
    },
    orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    include: withPractitioner,
  })
  return rows.map(toScheduleBlock)
}

export const findScheduleBlock = async (
  id: number,
): Promise<ScheduleBlock | null> => {
  const row = await prisma.scheduleBlock.findUnique({
    where: { id },
    include: withPractitioner,
  })
  return row ? toScheduleBlock(row) : null
}

// A block is saved even if there are appointments at that time. They stay as
// they are, and the reception decides what to do with each one. When it repeats,
// all the weeks are saved, or none of them.
export const createScheduleBlocks = async ({
  repeatUntil,
  ...draft
}: NewScheduleBlock): Promise<CreateScheduleBlocksResult> => {
  if (!(await practitionerExists(draft.practitionerId))) {
    return { ok: false, reason: 'practitioner_not_found' }
  }
  const seriesId = repeatUntil === null ? null : randomUUID()
  const rows = await prisma.scheduleBlock.createManyAndReturn({
    data: repeatedTimes({ ...draft, repeatUntil }).map((times) => ({
      ...draft,
      ...times,
      seriesId,
    })),
    include: withPractitioner,
  })
  return { ok: true, blocks: rows.map(toScheduleBlock) }
}

// The changed week of a series is not like the others any more, so it leaves the
// series: removing the rest does not remove it.
export const updateScheduleBlock = async (
  id: number,
  draft: DraftScheduleBlock,
): Promise<SaveScheduleBlockResult> => {
  if (!(await practitionerExists(draft.practitionerId))) {
    return { ok: false, reason: 'practitioner_not_found' }
  }
  // Someone can delete the block at the same time, so the update looks for it.
  const [row] = await prisma.scheduleBlock.updateManyAndReturn({
    where: { id },
    data: { ...draft, seriesId: null },
    include: withPractitioner,
  })
  return row
    ? { ok: true, block: toScheduleBlock(row) }
    : { ok: false, reason: 'not_found' }
}

// Unlike patients or appointments, nothing depends on a block and it has no
// history to keep: without it, the time is free again.
export const deleteScheduleBlock = async (id: number) => {
  const { count } = await prisma.scheduleBlock.deleteMany({ where: { id } })
  return count > 0
}

// The weeks that already passed stay in the schedule. It is false when there
// were none left.
export const deleteScheduleBlockSeries = async (seriesId: string) => {
  const { count } = await prisma.scheduleBlock.deleteMany({
    where: { seriesId, endsAt: { gt: dayStart(today()) } },
  })
  return count > 0
}

type Slot = {
  practitionerId: number
  startsAt: Date | string
  endsAt: Date | string
}

// Whose block takes that time, or null when it is free.
export const findBlockOwner = async ({
  practitionerId,
  startsAt,
  endsAt,
}: Slot): Promise<'clinic' | 'practitioner' | null> => {
  const block = await prisma.scheduleBlock.findFirst({
    where: {
      OR: [{ practitionerId: null }, { practitionerId }],
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
    },
    // The one of the clinic first.
    orderBy: { practitionerId: { sort: 'asc', nulls: 'first' } },
    select: { practitionerId: true },
  })
  if (!block) return null
  return block.practitionerId === null ? 'clinic' : 'practitioner'
}
