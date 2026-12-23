import { describe, expect, it } from 'vitest'
import { weekdays, type OpeningHours } from '@dental-clinic/shared'
import { isOpenDuring, mergeRanges, openRangesOn } from './open-ranges'

// Tuesday has a break, and Sunday opens in two ranges without one.
const hours: OpeningHours = {
  days: weekdays.map((weekday) => ({
    weekday,
    ranges:
      weekday === 2
        ? [
            { start: '09:00', end: '13:00' },
            { start: '17:00', end: '21:00' },
          ]
        : weekday === 7
          ? [
              { start: '09:00', end: '10:00' },
              { start: '10:00', end: '11:00' },
            ]
          : [],
  })),
}

const morning = { start: 540, end: 780 }
const afternoon = { start: 1020, end: 1260 }

describe('mergeRanges', () => {
  it('sorts them and joins the ones that touch or overlap', () => {
    expect(
      mergeRanges([
        { start: 100, end: 110 },
        { start: 20, end: 30 },
        { start: 0, end: 20 },
        { start: 5, end: 10 },
      ]),
    ).toEqual([
      { start: 0, end: 30 },
      { start: 100, end: 110 },
    ])
  })
})

describe('openRangesOn', () => {
  it('has the ranges of that day of the week', () => {
    expect(openRangesOn(hours, '2026-12-22')).toEqual([morning, afternoon])
  })

  it('is empty when the clinic is closed', () => {
    expect(openRangesOn(hours, '2026-12-23')).toEqual([])
  })

  it('counts Sunday as the last day', () => {
    expect(openRangesOn(hours, '2026-12-27')).toEqual([
      { start: 540, end: 660 },
    ])
  })
})

describe('isOpenDuring', () => {
  it.each([
    ['a whole range', morning, true],
    ['the break', { start: 780, end: 1020 }, false],
    ['the end of a range and the break', { start: 765, end: 795 }, false],
    ['both ranges and the break', { start: 540, end: 1260 }, false],
  ])('with %s', (_, range, expected) => {
    expect(isOpenDuring([morning, afternoon], range)).toBe(expected)
  })
})
