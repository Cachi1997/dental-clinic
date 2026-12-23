import { describe, expect, it } from 'vitest'
import { formatMinutes } from '@dental-clinic/shared'
import { freeSlots, toMinuteRange, visibleRange } from './day-layout'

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

describe('visibleRange', () => {
  it('is the opening hours when everything fits in them', () => {
    expect(show(visibleRange([]))).toBe('09:00-20:00')
    expect(show(visibleRange([range('09:00', '20:00')]))).toBe('09:00-20:00')
  })

  it('grows to whole hours to include every appointment', () => {
    const ranges = [range('08:20', '09:00'), range('19:30', '20:10')]

    expect(show(visibleRange(ranges))).toBe('08:00-21:00')
  })
})

describe('freeSlots', () => {
  const slots = (...busy: { start: number; end: number }[]) =>
    freeSlots({ start: 600, end: 660 }, busy).map(formatMinutes)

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
