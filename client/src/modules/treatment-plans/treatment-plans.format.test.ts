import { describe, expect, it } from 'vitest'
import type { Procedure, TreatmentPlanItem } from '@dental-clinic/shared'
import {
  describeCoverage,
  previewLines,
  toQuantities,
} from './treatment-plans.format'

const procedure = (id: number, name: string, price: number): Procedure => ({
  id,
  name,
  price,
  durationMinutes: 30,
  description: null,
  isActive: true,
})

describe('previewLines', () => {
  const procedures = [
    procedure(1, 'Obturación', 48000),
    procedure(2, 'Limpieza', 35000),
  ]
  const coverages = [
    {
      procedure: { id: 1, name: 'Obturación' },
      coveragePercentage: 30,
      coverageAmount: null,
    },
  ]

  it('has a line for each unit, with its price and coverage', () => {
    const chosen = [
      { procedureId: 1, quantity: 2 },
      { procedureId: 2, quantity: 1 },
    ]
    const filling = {
      name: 'Obturación',
      unitPrice: 48000,
      coveragePercentage: 30,
      coverageAmount: null,
    }
    expect(previewLines(chosen, procedures, coverages)).toEqual([
      { key: '1-0', ...filling },
      { key: '1-1', ...filling },
      {
        key: '2-0',
        name: 'Limpieza',
        unitPrice: 35000,
        coveragePercentage: null,
        coverageAmount: null,
      },
    ])
  })

  it('keeps the price of what the plan already had', () => {
    const item: TreatmentPlanItem = {
      id: 7,
      procedure: { id: 1, name: 'Obturación' },
      unitPrice: 40000,
      coveragePercentage: null,
      coverageAmount: null,
      performedOn: null,
    }
    const chosen = [{ procedureId: 1, quantity: 2 }]

    expect(toQuantities([item, item])).toEqual(chosen)
    expect(
      previewLines(chosen, procedures, coverages, [item]).map(
        ({ key, unitPrice }) => [key, unitPrice],
      ),
    ).toEqual([
      [7, 40000],
      ['1-0', 48000],
    ])
  })

  it('leaves out a row that is still empty', () => {
    const chosen = [{ procedureId: 0, quantity: 1 }]
    expect(previewLines(chosen, procedures, coverages)).toEqual([])
  })
})

it.each([
  [null, 'No tiene obra social: paga como particular.'],
  [true, 'Con la cobertura de OSDE, plan 310.'],
  [false, 'OSDE no tiene convenio: paga como particular.'],
])('describes the coverage with agreement %s', (hasAgreement, text) => {
  const insurancePlan =
    hasAgreement === null
      ? null
      : { id: 1, code: '310', insurer: { name: 'OSDE', hasAgreement } }
  expect(describeCoverage({ insurancePlan, coverages: [] })).toBe(text)
})
