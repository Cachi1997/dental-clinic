import { describe, expect, it } from 'vitest'
import type { Coverage, Procedure } from '@dental-clinic/shared'
import {
  coverageFormSchema,
  toRow,
  withPercentage,
  type CoverageRow,
} from './coverage-form'

const row = (
  procedureId: number,
  kind: CoverageRow['kind'],
  value: number | null,
): CoverageRow => ({ procedureId, kind, value })

describe('coverageFormSchema', () => {
  it('leaves out the procedures that are not covered', () => {
    const rows = [
      row(1, 'none', 30),
      row(2, 'percentage', 30),
      row(3, 'amount', 5000),
    ]
    expect(coverageFormSchema.parse({ rows })).toEqual({
      coverages: [
        { procedureId: 2, coveragePercentage: 30, coverageAmount: null },
        { procedureId: 3, coveragePercentage: null, coverageAmount: 5000 },
      ],
    })
  })

  it.each([
    ['percentage', null],
    ['percentage', NaN],
    ['percentage', 101],
    ['amount', null],
    ['amount', 0],
  ] as const)('rejects a %s of %s, in its row', (kind, value) => {
    const rows = [row(1, 'none', null), row(2, kind, value)]
    const { error } = coverageFormSchema.safeParse({ rows })

    expect(error?.issues.map(({ path }) => path.join('.'))).toEqual([
      'rows.1.value',
    ])
  })
})

describe('toRow', () => {
  const procedure: Procedure = {
    id: 1,
    name: 'Consulta',
    price: 0,
    durationMinutes: 15,
    description: null,
    isActive: true,
  }
  const coverage = (
    coveragePercentage: number | null,
    coverageAmount: number | null,
  ): Coverage => ({ procedure, coveragePercentage, coverageAmount })

  it('takes the coverage of the procedure', () => {
    expect(toRow(procedure, [])).toEqual(row(1, 'none', null))
    expect(toRow(procedure, [coverage(0, null)])).toEqual(
      row(1, 'percentage', 0),
    )
    expect(toRow(procedure, [coverage(null, 5000)])).toEqual(
      row(1, 'amount', 5000),
    )
  })
})

it('gives the same percentage to every procedure', () => {
  const rows = [
    row(1, 'none', null),
    row(2, 'percentage', 30),
    row(3, 'amount', 5000),
  ]
  expect(withPercentage(rows, 40)).toEqual([
    row(1, 'percentage', 40),
    row(2, 'percentage', 40),
    row(3, 'percentage', 40),
  ])
})
