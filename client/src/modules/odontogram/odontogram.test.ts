import { describe, expect, it } from 'vitest'
import { teeth, type ToothRecord } from '@dental-clinic/shared'
import {
  describeTooth,
  healthySurfaces,
  latestRecords,
  pastDays,
  quadrantsOf,
  recordsUntil,
  surfaceLabel,
  surfacePositions,
  usualDentition,
} from './odontogram'

describe('quadrantsOf', () => {
  it('draws the right side of the patient on the left', () => {
    expect(quadrantsOf('PERMANENT').map(({ codes }) => codes)).toEqual([
      [18, 17, 16, 15, 14, 13, 12, 11],
      [21, 22, 23, 24, 25, 26, 27, 28],
      [48, 47, 46, 45, 44, 43, 42, 41],
      [31, 32, 33, 34, 35, 36, 37, 38],
    ])
    expect(quadrantsOf('PRIMARY').map(({ codes }) => codes)).toEqual([
      [55, 54, 53, 52, 51],
      [61, 62, 63, 64, 65],
      [85, 84, 83, 82, 81],
      [71, 72, 73, 74, 75],
    ])
  })

  it('has every tooth, in the quadrant that its name says', () => {
    const quadrants = quadrantsOf('BOTH')

    expect(quadrants.flatMap(({ codes }) => codes).sort()).toEqual(
      teeth.map(({ code }) => code).sort(),
    )
    for (const { label, codes } of quadrants) {
      for (const code of codes) {
        const name = teeth.find((tooth) => tooth.code === code)!.name
        expect(name).toContain(label.toLowerCase())
      }
    }
  })
})

describe('surfacePositions', () => {
  it.each([
    [16, { buccal: 'top', mesial: 'right' }],
    [26, { buccal: 'top', mesial: 'left' }],
    [36, { buccal: 'bottom', mesial: 'left' }],
    [46, { buccal: 'bottom', mesial: 'right' }],
    [55, { buccal: 'top', mesial: 'right' }],
    [75, { buccal: 'bottom', mesial: 'left' }],
  ])('places the surfaces of the tooth %i', (code, expected) => {
    const positions = surfacePositions(code)

    expect(positions).toMatchObject(expected)
    expect(new Set(Object.values(positions)).size).toBe(5)
  })
})

describe('surfaceLabel', () => {
  it.each([
    ['lingual', 16, 'Palatina'],
    ['lingual', 36, 'Lingual'],
    ['occlusal', 16, 'Oclusal'],
    ['occlusal', 13, 'Incisal'],
    ['occlusal', 54, 'Oclusal'],
  ] as const)('names %s of the tooth %i', (surface, code, label) => {
    expect(surfaceLabel(surface, code)).toBe(label)
  })
})

describe('usualDentition', () => {
  it.each([
    [null, 'PERMANENT'],
    ['2020-12-26', 'PRIMARY'],
    ['2020-12-25', 'BOTH'],
    ['2013-12-26', 'BOTH'],
    ['2013-12-25', 'PERMANENT'],
  ])('with the date of birth %s it is %s', (birthDate, expected) => {
    expect(usualDentition(birthDate, '2026-12-25')).toBe(expected)
  })
})

describe('latestRecords', () => {
  it('keeps the first record of each tooth', () => {
    const records = [
      { id: 3, toothCode: 11 },
      { id: 2, toothCode: 12 },
      { id: 1, toothCode: 11 },
    ] as ToothRecord[]

    expect([...latestRecords(records).values()].map(({ id }) => id)).toEqual([
      3, 2,
    ])
  })
})

describe('the history', () => {
  // The first one is still December 23 at the clinic.
  const records = [
    { id: 4, recordedAt: '2026-12-24T02:30:00.000Z' },
    { id: 3, recordedAt: '2026-12-23T13:00:00.000Z' },
    { id: 2, recordedAt: '2026-06-10T13:00:00.000Z' },
    { id: 1, recordedAt: '2025-03-01T13:00:00.000Z' },
  ] as ToothRecord[]

  it('has the days before the last one', () => {
    expect(pastDays(records)).toEqual(['2026-06-10', '2025-03-01'])
    expect(pastDays([])).toEqual([])
  })

  it('goes back to the end of a day', () => {
    const idsUntil = (day: string) =>
      recordsUntil(records, day).map(({ id }) => id)

    expect(idsUntil('2026-12-23')).toEqual([4, 3, 2, 1])
    expect(idsUntil('2026-06-10')).toEqual([2, 1])
  })
})

describe('describeTooth', () => {
  const natural = { condition: 'NATURAL', surfaces: healthySurfaces } as const

  it.each([
    [undefined, 'Sin revisar'],
    [natural, 'Sana'],
    [
      { ...natural, condition: 'IMPLANT_CROWN' as const },
      'Implante con corona',
    ],
    [
      {
        ...natural,
        surfaces: {
          ...healthySurfaces,
          lingual: 'CARIES' as const,
          mesial: 'CARIES' as const,
          occlusal: 'FILLED' as const,
        },
      },
      'Caries en palatina y mesial. Obturada en oclusal.',
    ],
  ])('says how it is', (state, expected) => {
    expect(describeTooth(26, state)).toBe(expected)
  })
})
