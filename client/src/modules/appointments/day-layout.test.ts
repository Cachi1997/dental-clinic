import { describe, expect, it } from 'vitest'
import { formatMinutes } from '@dental-clinic/shared'
import {
  DAY_STEP,
  freeSlots,
  gapsBetween,
  place,
  toMinuteRange,
  totalHeight,
  visibleRanges,
} from './day-layout'

const range = (start: string, end: string) =>
  toMinuteRange({
    startsAt: `2026-12-22T${start}:00-03:00`,
    endsAt: `2026-12-22T${end}:00-03:00`,
  })

const show = ({ start, end }: { start: number; end: number }) =>
  `${formatMinutes(start)}-${formatMinutes(end)}`

describe('toMinuteRange', () => {
  it('counts the minutes since midnight at the clinic', () => {
    expect(range('10:15', '11:00')).toEqual({ start: 615, end: 660 })
  })

  it('stops at the end of the day', () => {
    const overnight = toMinuteRange({
      startsAt: '2026-12-22T23:30:00-03:00',
      endsAt: '2026-12-23T00:30:00-03:00',
    })

    expect(show(overnight)).toBe('23:30-24:00')
  })
})

const morning = { start: 540, end: 780 }
const afternoon = { start: 1020, end: 1260 }

describe('visibleRanges', () => {
  const visible = (...appointments: { start: number; end: number }[]) =>
    visibleRanges([morning, afternoon], appointments).map(show)

  it('is the opening hours when everything fits in them', () => {
    expect(visible(range('09:00', '13:00'), range('20:30', '21:00'))).toEqual([
      '09:00-13:00',
      '17:00-21:00',
    ])
  })

  it('grows to whole hours to include the appointments before or after', () => {
    expect(visible(range('08:15', '09:00'), range('20:30', '21:15'))).toEqual([
      '08:00-13:00',
      '17:00-22:00',
    ])
  })

  it('shows the hours of an appointment during the break', () => {
    expect(visible(range('14:15', '14:45'))).toEqual([
      '09:00-13:00',
      '14:00-15:00',
      '17:00-21:00',
    ])
    expect(visible(range('12:45', '17:15'))).toEqual(['09:00-21:00'])
  })

  it('only has the appointments when the clinic is closed', () => {
    expect(visibleRanges([], [])).toEqual([])
    expect(visibleRanges([], [range('10:15', '10:30')]).map(show)).toEqual([
      '10:00-11:00',
    ])
  })
})

describe('place', () => {
  const visible = [morning, afternoon]

  it('puts the gap and what comes after it below the first part', () => {
    const [gap] = gapsBetween(visible)

    expect(show(gap)).toBe('13:00-17:00')
    expect(place(range('09:15', '09:45'), visible, DAY_STEP)).toEqual({
      top: 30,
      height: 60,
    })
    // The morning takes 480 pixels, and the gap 32.
    expect(place(gap, visible, DAY_STEP)).toEqual({ top: 480, height: 32 })
    expect(place(range('17:00', '17:15'), visible, DAY_STEP)).toEqual({
      top: 512,
      height: 30,
    })
    expect(totalHeight(visible, DAY_STEP)).toBe(992)
  })

  it('has no height without visible parts', () => {
    expect(totalHeight([], DAY_STEP)).toBe(0)
  })
})

describe('freeSlots', () => {
  const slots = (...busy: { start: number; end: number }[]) =>
    freeSlots([{ start: 600, end: 660 }], busy).map(formatMinutes)

  it('has one every 15 minutes', () => {
    expect(slots()).toEqual(['10:00', '10:15', '10:30', '10:45'])
  })

  it('leaves out the ones taken by an appointment', () => {
    expect(slots(range('10:15', '10:45'))).toEqual(['10:00', '10:45'])
  })

  it('leaves out the ones an appointment takes only in part', () => {
    expect(slots(range('10:20', '10:40'))).toEqual(['10:00', '10:45'])
  })
})
