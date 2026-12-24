import {
  addDays,
  clinicDate,
  clinicTime,
  dayEnd,
  dayStart,
  isAllDay,
  toMinutes,
  type ScheduleBlock,
} from '@dental-clinic/shared'
import { formatDate } from '../../lib/format-date'
import type { MinuteRange } from '../opening-profiles/open-ranges'

type TimeRange = Pick<ScheduleBlock, 'startsAt' | 'endsAt'>

const MINUTES_IN_DAY = 24 * 60

// It ends at the midnight after its last day.
export const lastDay = ({ endsAt }: TimeRange) =>
  addDays(clinicDate(endsAt), -1)

const formatHours = ({ startsAt, endsAt }: TimeRange) =>
  `de ${clinicTime(startsAt)} a ${clinicTime(endsAt)}`

export const formatOwner = ({ practitioner }: ScheduleBlock) =>
  practitioner
    ? `${practitioner.lastName}, ${practitioner.firstName}`
    : 'Todo el consultorio'

// 'Del 04/01/2027 al 18/01/2027', 'El 25/12/2026' or 'El 24/12/2026, de 14:00 a
// 17:00'.
export const formatWhen = (block: TimeRange) => {
  const first = clinicDate(block.startsAt)
  if (!isAllDay(block)) return `El ${formatDate(first)}, ${formatHours(block)}`
  const last = lastDay(block)
  return first === last
    ? `El ${formatDate(first)}`
    : `Del ${formatDate(first)} al ${formatDate(last)}`
}

// For somebody who already sees the day: 'Galiano, Laura · de 14:00 a 17:00 ·
// Curso'.
export const describeBlock = (block: ScheduleBlock) =>
  [
    formatOwner(block),
    isAllDay(block) ? 'todo el día' : formatHours(block),
    block.reason,
  ]
    .filter(Boolean)
    .join(' · ')

export const touchesDay = ({ startsAt, endsAt }: TimeRange, date: string) =>
  startsAt < dayEnd(date).toISOString() && endsAt > dayStart(date).toISOString()

// The minutes of a 'YYYY-MM-DD' day that the block takes. The block has to touch
// that day.
export const blockedMinutes = (
  { startsAt, endsAt }: TimeRange,
  date: string,
): MinuteRange => ({
  start:
    startsAt <= dayStart(date).toISOString()
      ? 0
      : toMinutes(clinicTime(startsAt)),
  end:
    endsAt >= dayEnd(date).toISOString()
      ? MINUTES_IN_DAY
      : toMinutes(clinicTime(endsAt)),
})
