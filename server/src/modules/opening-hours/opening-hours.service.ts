import {
  formatMinutes,
  toMinutes,
  weekdays,
  type OpeningHours,
} from '@dental-clinic/shared'
import { prisma } from '../../prisma'

export const getOpeningHours = async (): Promise<OpeningHours> => {
  const rows = await prisma.openingRange.findMany({
    orderBy: { startMinute: 'asc' },
  })
  return {
    days: weekdays.map((weekday) => ({
      weekday,
      ranges: rows
        .filter((row) => row.weekday === weekday)
        .map(({ startMinute, endMinute }) => ({
          start: formatMinutes(startMinute),
          end: formatMinutes(endMinute),
        })),
    })),
  }
}

export const replaceOpeningHours = async ({
  days,
}: OpeningHours): Promise<OpeningHours> => {
  await prisma.$transaction([
    // Two weeks saved at the same time wait for each other. Without the lock,
    // the ranges of both could end up mixed.
    prisma.$executeRaw`LOCK TABLE opening_ranges IN SHARE ROW EXCLUSIVE MODE`,
    prisma.openingRange.deleteMany(),
    prisma.openingRange.createMany({
      data: days.flatMap(({ weekday, ranges }) =>
        ranges.map(({ start, end }) => ({
          weekday,
          startMinute: toMinutes(start),
          endMinute: toMinutes(end),
        })),
      ),
    }),
  ])
  return getOpeningHours()
}
