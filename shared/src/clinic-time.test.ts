import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addDays,
  addMonths,
  clinicDate,
  clinicMoment,
  clinicTime,
  dayEnd,
  dayStart,
  monthRange,
  today,
  weekOf,
} from './clinic-time'

describe('today', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    ['2026-12-23T02:59:00Z', '2026-12-22'],
    ['2026-12-23T03:00:00Z', '2026-12-23'],
  ])('at %s is %s in Argentina', (now, expected) => {
    vi.useFakeTimers({ now: new Date(now) })

    expect(today()).toBe(expected)
  })
})

describe('clinicMoment, clinicDate and clinicTime', () => {
  it('convert between the time at the clinic and a moment', () => {
    const moment = clinicMoment('2026-12-22', '22:30').toISOString()

    expect(moment).toBe('2026-12-23T01:30:00.000Z')
    expect(clinicDate(moment)).toBe('2026-12-22')
    expect(clinicTime(moment)).toBe('22:30')
  })

  it('write midnight as 00:00', () => {
    expect(clinicTime('2026-12-22T03:00:00Z')).toBe('00:00')
  })
})

describe('addDays', () => {
  it.each([
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-03-01', -1, '2027-02-28'],
  ])('moves %s by %i to %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected)
  })
})

describe('dayStart and dayEnd', () => {
  it('go from midnight to midnight in Argentina', () => {
    expect(dayStart('2026-12-31').toISOString()).toBe(
      '2026-12-31T03:00:00.000Z',
    )
    expect(dayEnd('2026-12-31').toISOString()).toBe('2027-01-01T03:00:00.000Z')
  })
})

describe('weekOf', () => {
  it.each(['2026-12-28', '2026-12-31', '2027-01-03'])(
    'goes from Monday to Sunday for %s',
    (date) => {
      expect(weekOf(date)).toEqual([
        '2026-12-28',
        '2026-12-29',
        '2026-12-30',
        '2026-12-31',
        '2027-01-01',
        '2027-01-02',
        '2027-01-03',
      ])
    },
  )
})

describe('months', () => {
  it.each([
    ['2026-12', 1, '2027-01'],
    ['2027-01', -1, '2026-12'],
    ['2026-05', -12, '2025-05'],
  ])('moves %s by %i', (month, months, expected) => {
    expect(addMonths(month, months)).toBe(expected)
  })

  it.each([
    ['2026-02', '2026-02-28'],
    ['2028-02', '2028-02-29'],
    ['2026-12', '2026-12-31'],
  ])('knows the last day of %s', (month, to) => {
    expect(monthRange(month)).toEqual({ from: `${month}-01`, to })
  })
})
