import {
  APPOINTMENT_STEP_MINUTES,
  clinicTime,
  toMinutes,
  type Appointment,
} from '@dental-clinic/shared'
import {
  isOpenDuring,
  mergeRanges,
  type MinuteRange,
} from '../opening-profiles/open-ranges'

type TimeRange = Pick<Appointment, 'startsAt' | 'endsAt'>

// The height in pixels of 15 minutes, the shortest appointment. One line of text
// fits in it.
export const DAY_STEP = 30
export const WEEK_STEP = 20

const toPixels = ({ start, end }: MinuteRange, step: number) =>
  ((end - start) / APPOINTMENT_STEP_MINUTES) * step

// The strip that takes the place of the hours when the clinic is closed.
const GAP_HEIGHT = 32
const MINUTES_IN_DAY = 24 * 60

export const toMinuteRange = ({ startsAt, endsAt }: TimeRange): MinuteRange => {
  const start = toMinutes(clinicTime(startsAt))
  const duration = (Date.parse(endsAt) - Date.parse(startsAt)) / 60_000
  // One that goes past midnight is shown until the end of the day.
  return { start, end: Math.min(start + duration, MINUTES_IN_DAY) }
}

// The parts of the day to show: the opening hours, plus the whole hours of the
// appointments outside them.
export const visibleRanges = (
  open: MinuteRange[],
  appointments: MinuteRange[],
): MinuteRange[] =>
  mergeRanges([
    ...open,
    ...appointments
      .filter((range) => !isOpenDuring(open, range))
      .map(({ start, end }) => ({
        start: Math.floor(start / 60) * 60,
        end: Math.ceil(end / 60) * 60,
      })),
  ])

// The time between the visible parts.
export const gapsBetween = (visible: MinuteRange[]): MinuteRange[] =>
  visible
    .slice(1)
    .map(({ start }, index) => ({ start: visible[index].end, end: start }))

// Where to draw a range that is inside one of the visible parts. Each part
// goes below the previous one, with the strip of the gap in the middle.
export const place = (
  range: MinuteRange,
  visible: MinuteRange[],
  step: number,
) => {
  const previous = visible.filter(({ end }) => end <= range.start)
  // The start of a gap is also the end of a part: the gap goes right below it.
  const current = visible.find(
    ({ start, end }) => start <= range.start && range.start < end,
  )
  const above = previous.reduce(
    (total, part) => total + toPixels(part, step),
    0,
  )
  return current
    ? {
        top:
          above +
          previous.length * GAP_HEIGHT +
          toPixels({ start: current.start, end: range.start }, step),
        height: toPixels(range, step),
      }
    : { top: above + (previous.length - 1) * GAP_HEIGHT, height: GAP_HEIGHT }
}

export const totalHeight = (visible: MinuteRange[], step: number) => {
  const last = visible.at(-1)
  if (!last) return 0
  const { top, height } = place(last, visible, step)
  return top + height
}

const steps = ({ start, end }: MinuteRange, size: number) =>
  Array.from(
    { length: (end - start) / size },
    (_, index) => start + index * size,
  )

export const slotsIn = (visible: MinuteRange[]) =>
  visible.flatMap((range) => steps(range, APPOINTMENT_STEP_MINUTES))

// The slots of a chair that no appointment touches.
export const freeSlots = (visible: MinuteRange[], busy: MinuteRange[]) =>
  slotsIn(visible).filter(
    (slot) =>
      !busy.some(
        ({ start, end }) =>
          start < slot + APPOINTMENT_STEP_MINUTES && slot < end,
      ),
  )
