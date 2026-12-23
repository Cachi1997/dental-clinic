import {
  APPOINTMENT_STEP_MINUTES,
  clinicTime,
  type Appointment,
} from '@dental-clinic/shared'

type TimeRange = Pick<Appointment, 'startsAt' | 'endsAt'>

// Minutes since midnight, at the clinic.
export type MinuteRange = { start: number; end: number }

const MINUTES_IN_DAY = 24 * 60

// The hours the clinic is open, from 9 to 20.
const openingHours: MinuteRange = { start: 9 * 60, end: 20 * 60 }

export const toMinuteRange = ({ startsAt, endsAt }: TimeRange): MinuteRange => {
  const [hours, minutes] = clinicTime(startsAt).split(':').map(Number)
  const start = hours * 60 + minutes
  const duration = (Date.parse(endsAt) - Date.parse(startsAt)) / 60_000
  // One that goes past midnight is shown until the end of the day.
  return { start, end: Math.min(start + duration, MINUTES_IN_DAY) }
}

// The part of the day to show: the opening hours, extended to whole hours when
// an appointment starts earlier or ends later.
export const visibleRange = (ranges: MinuteRange[]): MinuteRange => ({
  start: Math.min(
    openingHours.start,
    ...ranges.map(({ start }) => Math.floor(start / 60) * 60),
  ),
  end: Math.max(
    openingHours.end,
    ...ranges.map(({ end }) => Math.ceil(end / 60) * 60),
  ),
})

const steps = ({ start, end }: MinuteRange, size: number) =>
  Array.from(
    { length: (end - start) / size },
    (_, index) => start + index * size,
  )

export const slotsIn = (visible: MinuteRange) =>
  steps(visible, APPOINTMENT_STEP_MINUTES)

// The slots of a chair that no appointment touches.
export const freeSlots = (visible: MinuteRange, busy: MinuteRange[]) =>
  slotsIn(visible).filter(
    (slot) =>
      !busy.some(
        ({ start, end }) =>
          start < slot + APPOINTMENT_STEP_MINUTES && slot < end,
      ),
  )

// 570 as '09:30'.
export const formatMinutes = (minutes: number) => {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}
