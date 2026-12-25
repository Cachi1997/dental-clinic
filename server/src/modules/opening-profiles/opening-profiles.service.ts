import {
  formatMinutes,
  toMinutes,
  weekdays,
  type DraftOpeningProfile,
  type NewOpeningProfile,
  type OpeningProfile,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'
import type { Prisma } from '../../generated/prisma/client'
import { isExclusionViolation, retryIfCancelled } from '../../lib/prisma-errors'

export type OpeningProfileFailure =
  | 'not_found'
  | 'practitioner_not_found'
  | 'name_taken'
  | 'dates_taken'
  | 'default_with_dates'
  | 'clinic_without_default'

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
  practitionerId: row.practitionerId,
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

const save = async (
  write: () => Promise<ProfileRow>,
): Promise<SaveOpeningProfileResult> => {
  try {
    return { ok: true, profile: toProfile(await retryIfCancelled(write)) }
  } catch (error) {
    // The constraint compares the names without case.
    if (isExclusionViolation(error, 'opening_profiles_name_excl')) {
      return { ok: false, reason: 'name_taken' }
    }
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
  draft: NewOpeningProfile,
): Promise<SaveOpeningProfileResult> => {
  const { practitionerId } = draft
  let isDefault = false

  if (practitionerId !== null) {
    const practitioner = await prisma.practitioner.findUnique({
      where: { id: practitionerId },
      select: { _count: { select: { openingProfiles: true } } },
    })
    if (!practitioner) return { ok: false, reason: 'practitioner_not_found' }
    // The first hours of a practitioner are used right away. Otherwise they
    // would be stored, and the practitioner would stay with the ones of the
    // clinic.
    isDefault = practitioner._count.openingProfiles === 0 && !draft.startsOn
  }

  return save(() =>
    prisma.openingProfile.create({
      data: {
        ...toData(draft),
        practitionerId,
        isDefault,
        ranges: { create: toRanges(draft) },
      },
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

  return save(() =>
    prisma.$transaction(async (tx) => {
      // Goes first because it locks the row: two updates of the same profile
      // wait for each other, so their ranges cannot end up mixed.
      await tx.openingProfile.update({ where: { id }, data: toData(draft) })

      // Only what changes, to keep the history of changes clear. The old ones
      // go first: a new one can overlap them.
      const ranges = toRanges(draft)
      await tx.openingRange.deleteMany({
        where: { profileId: id, NOT: { OR: ranges } },
      })
      const kept = await tx.openingRange.findMany({ where: { profileId: id } })
      await tx.openingRange.createMany({
        data: ranges
          .filter(
            (range) =>
              !kept.some(
                (item) =>
                  item.weekday === range.weekday &&
                  item.startMinute === range.startMinute &&
                  item.endMinute === range.endMinute,
              ),
          )
          .map((range) => ({ ...range, profileId: id })),
      })
      return tx.openingProfile.findUniqueOrThrow({
        where: { id },
        include: withRanges,
      })
    }),
  )
}

// A practitioner can stop having a default, and goes back to the hours of the
// clinic. The clinic always needs one.
export const setDefaultOpeningProfile = async (
  id: number,
  isDefault: boolean,
): Promise<SaveOpeningProfileResult> => {
  const current = await prisma.openingProfile.findUnique({
    where: { id },
    select: { startsOn: true, isDefault: true, practitionerId: true },
  })
  if (!current) return { ok: false, reason: 'not_found' }
  const { startsOn, practitionerId } = current
  if (isDefault && startsOn) return { ok: false, reason: 'default_with_dates' }
  if (!isDefault && current.isDefault && practitionerId === null) {
    return { ok: false, reason: 'clinic_without_default' }
  }

  return save(async () => {
    const [, , row] = await prisma.$transaction([
      // Two changes at the same time wait for each other. Without the lock, the
      // second one would not see the default that the first one just set.
      prisma.$executeRaw`LOCK TABLE opening_profiles IN SHARE ROW EXCLUSIVE MODE`,
      prisma.openingProfile.updateMany({
        // When it stops being the default, no other profile changes.
        where: { practitionerId, isDefault: true, ...(!isDefault && { id }) },
        data: { isDefault: false },
      }),
      prisma.openingProfile.update({
        where: { id },
        data: { isDefault },
        include: withRanges,
      }),
    ])
    return row
  })
}
