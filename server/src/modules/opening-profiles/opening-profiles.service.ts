import {
  formatMinutes,
  toMinutes,
  weekdays,
  type DraftOpeningProfile,
  type OpeningProfile,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { Prisma } from '../../generated/prisma/client'
import {
  isExclusionViolation,
  isUniqueViolation,
} from '../../lib/prisma-errors'

export type OpeningProfileFailure =
  'not_found' | 'name_taken' | 'dates_taken' | 'default_with_dates'

export type SaveOpeningProfileResult =
  | { ok: true; profile: OpeningProfile }
  | { ok: false; reason: OpeningProfileFailure }

const withRanges = {
  ranges: { orderBy: { startMinute: 'asc' } },
} satisfies Prisma.OpeningProfileInclude

type ProfileRow = Prisma.OpeningProfileGetPayload<{
  include: typeof withRanges
}>

// The database stores DATE columns as a Date at midnight UTC; the API uses
// 'YYYY-MM-DD' strings.
const toDate = (value: string | null) => (value ? new Date(value) : null)
const fromDate = (value: Date | null) =>
  value?.toISOString().slice(0, 10) ?? null

const toProfile = (row: ProfileRow): OpeningProfile => ({
  id: row.id,
  name: row.name,
  isDefault: row.isDefault,
  startsOn: fromDate(row.startsOn),
  endsOn: fromDate(row.endsOn),
  days: weekdays.map((weekday) => ({
    weekday,
    ranges: row.ranges
      .filter((range) => range.weekday === weekday)
      .map(({ startMinute, endMinute }) => ({
        start: formatMinutes(startMinute),
        end: formatMinutes(endMinute),
      })),
  })),
})

const toData = ({ name, startsOn, endsOn }: DraftOpeningProfile) => ({
  name,
  startsOn: toDate(startsOn),
  endsOn: toDate(endsOn),
})

const toRanges = ({ days }: DraftOpeningProfile) =>
  days.flatMap(({ weekday, ranges }) =>
    ranges.map(({ start, end }) => ({
      weekday,
      startMinute: toMinutes(start),
      endMinute: toMinutes(end),
    })),
  )

// The unique index only rejects exact duplicates, so "Verano" and "verano" are
// compared here without case. The profile being updated is left out.
const isNameTaken = async (name: string, exceptId?: number) => {
  const match = await prisma.openingProfile.findFirst({
    where: {
      name: { equals: name, mode: 'insensitive' },
      ...(exceptId !== undefined && { id: { not: exceptId } }),
    },
    select: { id: true },
  })
  return match !== null
}

const save = async (
  write: () => Promise<ProfileRow>,
): Promise<SaveOpeningProfileResult> => {
  try {
    return { ok: true, profile: toProfile(await write()) }
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: 'name_taken' }
    if (isExclusionViolation(error, 'opening_profiles_dates_overlap_excl')) {
      return { ok: false, reason: 'dates_taken' }
    }
    throw error
  }
}

export const listOpeningProfiles = async (): Promise<OpeningProfile[]> => {
  const rows = await prisma.openingProfile.findMany({
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    include: withRanges,
  })
  return rows.map(toProfile)
}

export const createOpeningProfile = async (
  draft: DraftOpeningProfile,
): Promise<SaveOpeningProfileResult> => {
  if (await isNameTaken(draft.name)) return { ok: false, reason: 'name_taken' }

  return save(() =>
    prisma.openingProfile.create({
      data: { ...toData(draft), ranges: { create: toRanges(draft) } },
      include: withRanges,
    }),
  )
}

export const updateOpeningProfile = async (
  id: number,
  draft: DraftOpeningProfile,
): Promise<SaveOpeningProfileResult> => {
  const current = await prisma.openingProfile.findUnique({
    where: { id },
    select: { isDefault: true },
  })
  if (!current) return { ok: false, reason: 'not_found' }
  if (current.isDefault && draft.startsOn) {
    return { ok: false, reason: 'default_with_dates' }
  }
  if (await isNameTaken(draft.name, id)) {
    return { ok: false, reason: 'name_taken' }
  }

  return save(async () => {
    const [, , , row] = await prisma.$transaction([
      // Goes first because it locks the row: two updates of the same profile
      // wait for each other, so their ranges cannot end up mixed.
      prisma.openingProfile.update({ where: { id }, data: toData(draft) }),
      prisma.openingRange.deleteMany({ where: { profileId: id } }),
      prisma.openingRange.createMany({
        data: toRanges(draft).map((range) => ({ ...range, profileId: id })),
      }),
      prisma.openingProfile.findUniqueOrThrow({
        where: { id },
        include: withRanges,
      }),
    ])
    return row
  })
}

export const makeDefaultOpeningProfile = async (
  id: number,
): Promise<SaveOpeningProfileResult> => {
  const current = await prisma.openingProfile.findUnique({
    where: { id },
    select: { startsOn: true },
  })
  if (!current) return { ok: false, reason: 'not_found' }
  if (current.startsOn) return { ok: false, reason: 'default_with_dates' }

  return save(async () => {
    const [, , row] = await prisma.$transaction([
      // Two changes at the same time wait for each other. Without the lock, the
      // second one would not see the default that the first one just set.
      prisma.$executeRaw`LOCK TABLE opening_profiles IN SHARE ROW EXCLUSIVE MODE`,
      prisma.openingProfile.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      }),
      prisma.openingProfile.update({
        where: { id },
        data: { isDefault: true },
        include: withRanges,
      }),
    ])
    return row
  })
}
