import { describe, expect, it } from 'vitest'
import { weekdays, type OpeningProfile } from '@dental-clinic/shared'
import { isOpenDuring, mergeRanges, openRangesOn } from './open-ranges'

// Tuesday has a break, and Sunday opens in two ranges without one.
const usual: OpeningProfile = {
  id: 1,
  practitionerId: null,
  name: 'Habitual',
  isDefault: true,
  startsOn: null,
  endsOn: null,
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

// The last week of the year is closed.
const holidays: OpeningProfile = {
  id: 2,
  practitionerId: null,
  name: 'Fiestas',
  isDefault: false,
  startsOn: '2026-12-28',
  endsOn: '2027-01-03',
  days: weekdays.map((weekday) => ({ weekday, ranges: [] })),
}
const profiles = [usual, holidays]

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
    expect(openRangesOn(profiles, '2026-12-22')).toEqual([morning, afternoon])
  })

  it('is empty when the clinic is closed', () => {
    expect(openRangesOn(profiles, '2026-12-23')).toEqual([])
  })

  it('uses the profile of that date', () => {
    expect(openRangesOn(profiles, '2026-12-29')).toEqual([])
    expect(openRangesOn(profiles, '2027-01-05')).toEqual([morning, afternoon])
  })

  it('counts Sunday as the last day', () => {
    expect(openRangesOn(profiles, '2026-12-27')).toEqual([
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
