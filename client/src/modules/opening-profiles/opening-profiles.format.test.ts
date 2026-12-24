import { expect, it } from 'vitest'
import type { OpeningProfile } from '@dental-clinic/shared'
import { formatRanges, formatUse } from './opening-profiles.format'

const profile: OpeningProfile = {
  id: 1,
  practitionerId: null,
  name: 'Verano',
  isDefault: false,
  startsOn: null,
  endsOn: null,
  days: [],
}
const summer = { startsOn: '2026-12-15', endsOn: '2027-02-28' }

it('joins the ranges of a day', () => {
  expect(
    formatRanges([
      { start: 540, end: 780 },
      { start: 1020, end: 1260 },
    ]),
  ).toBe('de 09:00 a 13:00 y de 17:00 a 21:00')
})

it.each([
  ['the default one', { isDefault: true }, /^Por defecto/],
  ['one without dates', {}, /^Guardado, sin usar$/],
  ['one with dates', summer, /^Del 15\/12\/2026 al 28\/02\/2027$/],
  [
    'one that is over',
    { startsOn: '2025-12-15', endsOn: '2026-02-28' },
    /\(terminó\)$/,
  ],
])('says when %s is used', (_, overrides, expected) => {
  expect(formatUse({ ...profile, ...overrides }, '2026-12-23')).toMatch(
    expected,
  )
})
