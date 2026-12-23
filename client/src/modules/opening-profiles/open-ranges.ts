import {
  openingProfileOn,
  toMinutes,
  type OpeningProfile,
} from '@dental-clinic/shared'

// Minutes since midnight, at the clinic.
export type MinuteRange = { start: number; end: number }

// Sorts the ranges and joins the ones that touch or overlap.
export const mergeRanges = (ranges: MinuteRange[]): MinuteRange[] =>
  ranges
    .toSorted((one, other) => one.start - other.start)
    .reduce<MinuteRange[]>((merged, range) => {
      const last = merged.at(-1)
      if (!last || range.start > last.end) return [...merged, range]
      const joined = {
        start: last.start,
        end: Math.max(last.end, range.end),
      }
      return [...merged.slice(0, -1), joined]
    }, [])

// When the clinic opens on a 'YYYY-MM-DD' day. Empty when it does not.
export const openRangesOn = (
  profiles: OpeningProfile[],
  date: string,
): MinuteRange[] => {
  // getUTCDay counts from Sunday, which is 0. Here Sunday is 7.
  const weekday = new Date(date).getUTCDay() || 7
  const profile = openingProfileOn(profiles, date)
  const day = profile?.days.find((item) => item.weekday === weekday)
  return mergeRanges(
    (day?.ranges ?? []).map(({ start, end }) => ({
      start: toMinutes(start),
      end: toMinutes(end),
    })),
  )
}

export const isOpenDuring = (open: MinuteRange[], range: MinuteRange) =>
  open.some(({ start, end }) => start <= range.start && range.end <= end)
