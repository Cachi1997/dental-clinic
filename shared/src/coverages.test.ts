import { describe, expect, it } from 'vitest'
import { draftCoveragesSchema, patientShare } from './coverages'

const errorsOf = (coverages: unknown) =>
  draftCoveragesSchema
    .safeParse({ coverages })
    .error?.issues.map(({ path }) => path.join('.')) ?? []

const coverage = (
  coveragePercentage: number | null,
  coverageAmount: number | null,
) => ({ procedureId: 1, coveragePercentage, coverageAmount })

describe('draftCoveragesSchema', () => {
  it.each([
    [30, null],
    [0, null],
    [100, null],
    [33.33, null],
    [null, 5000],
  ])('accepts %s % or $ %s', (percentage, amount) => {
    expect(errorsOf([coverage(percentage, amount)])).toEqual([])
  })

  it.each([
    [30, 5000, 'coveragePercentage'],
    [null, null, 'coveragePercentage'],
    [-1, null, 'coveragePercentage'],
    [101, null, 'coveragePercentage'],
    [null, 0, 'coverageAmount'],
  ])('rejects %s % and $ %s', (percentage, amount, field) => {
    expect(errorsOf([coverage(percentage, amount)])).toEqual([
      `coverages.0.${field}`,
    ])
  })

  it('rejects a repeated procedure', () => {
    expect(errorsOf([coverage(30, null), coverage(null, 5000)])).toEqual([
      'coverages',
    ])
  })
})

describe('patientShare', () => {
  it.each([
    [48000, 30, null, 33600],
    [48000, null, 5000, 43000],
    [48000, null, null, 48000],
    [48000, 100, null, 0],
    // It is never negative.
    [48000, null, 50000, 0],
    // It is rounded to cents.
    [100, 33.33, null, 66.67],
    [0.1, 50, null, 0.05],
  ])(
    'for a price of %s, with %s % or $ %s, is %s',
    (price, coveragePercentage, coverageAmount, share) => {
      expect(patientShare(price, { coveragePercentage, coverageAmount })).toBe(
        share,
      )
    },
  )
})
