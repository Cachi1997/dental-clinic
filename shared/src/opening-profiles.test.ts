import { describe, expect, it } from 'vitest'
import { openingProfileOn, type OpeningProfile } from './opening-profiles'

const profile = (
  name: string,
  overrides: Partial<OpeningProfile> = {},
): OpeningProfile => ({
  id: 1,
  practitionerId: null,
  name,
  isDefault: false,
  startsOn: null,
  endsOn: null,
  days: [],
  ...overrides,
})

describe('openingProfileOn', () => {
  const profiles = [
    profile('Habitual', { isDefault: true }),
    profile('Invierno'),
    profile('Verano', { startsOn: '2026-12-15', endsOn: '2027-02-28' }),
  ]

  it.each([
    ['2026-12-14', 'Habitual'],
    ['2026-12-15', 'Verano'],
    ['2027-01-10', 'Verano'],
    ['2027-02-28', 'Verano'],
    ['2027-03-01', 'Habitual'],
  ])('on %s is %s', (date, name) => {
    expect(openingProfileOn(profiles, date)?.name).toBe(name)
  })

  it('keeps the ones of each practitioner apart', () => {
    const all = [
      profile('De Galiano', { practitionerId: 7, isDefault: true }),
      profile('Enero de Medina', {
        practitionerId: 8,
        startsOn: '2027-01-01',
        endsOn: '2027-01-31',
      }),
      ...profiles,
    ]
    const nameOn = (date: string, practitionerId?: number) =>
      openingProfileOn(all, date, practitionerId)?.name

    expect(nameOn('2027-01-10')).toBe('Verano')
    expect(nameOn('2027-01-10', 7)).toBe('De Galiano')
    expect(nameOn('2027-01-10', 8)).toBe('Enero de Medina')
    expect(nameOn('2027-02-10', 8)).toBeUndefined()
  })

  it('is undefined without profiles', () => {
    expect(openingProfileOn([], '2026-12-14')).toBeUndefined()
  })
})
