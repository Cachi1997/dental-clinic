import { describe, expect, it } from 'vitest'
import {
  weekdays,
  type OpeningProfile,
  type OpeningRange,
} from '@dental-clinic/shared'
import { closedNotices } from './closed-notices'

// Open from Monday to Friday, at the same time every day.
const profile = (
  practitionerId: number | null,
  range: OpeningRange,
): OpeningProfile => ({
  id: practitionerId ?? 0,
  practitionerId,
  name: 'Habitual',
  isDefault: true,
  startsOn: null,
  endsOn: null,
  days: weekdays.map((weekday) => ({
    weekday,
    ranges: weekday <= 5 ? [range] : [],
  })),
})

const profiles = [
  profile(null, { start: '09:00', end: '20:00' }),
  profile(1, { start: '09:00', end: '13:00' }),
]
const withOwnHours = { id: 1, lastName: 'Galiano' }
const withoutOwnHours = { id: 2, lastName: 'Medina' }

const TUESDAY = '2026-12-22'
const SUNDAY = '2026-12-27'
const at10 = { start: 600, end: 630 }
const at15 = { start: 900, end: 930 }
const at21 = { start: 1260, end: 1290 }

describe('closedNotices', () => {
  it.each([
    ['open for both', TUESDAY, at10, withOwnHours, []],
    [
      'outside the hours of the practitioner',
      TUESDAY,
      at15,
      withOwnHours,
      ['Galiano atiende ese día de 09:00 a 13:00.'],
    ],
    [
      'with a practitioner who follows the clinic',
      TUESDAY,
      at15,
      withoutOwnHours,
      [],
    ],
    ['before choosing a practitioner', TUESDAY, at15, undefined, []],
    [
      'closed for the clinic only',
      TUESDAY,
      at21,
      withoutOwnHours,
      ['El consultorio abre ese día de 09:00 a 20:00.'],
    ],
    [
      'on a day that nobody works',
      SUNDAY,
      at10,
      withOwnHours,
      ['El consultorio no abre ese día.', 'Galiano no atiende ese día.'],
    ],
  ])('%s', (_, date, range, practitioner, expected) => {
    expect(closedNotices(profiles, { date, range, practitioner })).toEqual(
      expected,
    )
  })
})
