import { describe, expect, it } from 'vitest'
import type { TreatmentPlan } from '@dental-clinic/shared'
import { formatMoment, formatTooth, itemOptions } from './clinical-notes.format'

it('writes the moment with the time of the clinic', () => {
  expect(formatMoment('2026-12-25T01:30:00.000Z')).toBe(
    '24/12/2026 a las 22:30',
  )
})

it('names a tooth', () => {
  expect(formatTooth(26)).toBe('26 · Primer molar superior izquierdo')
})

describe('itemOptions', () => {
  const plan = (
    id: number,
    status: TreatmentPlan['status'],
    items: [id: number, performedOn: string | null][],
  ): TreatmentPlan => ({
    id,
    status,
    createdOn: '2026-12-24',
    approvedOn: null,
    rejectedOn: null,
    completedOn: null,
    voidedOn: null,
    patient: { id: 1, firstName: 'Ana', lastName: 'Pérez' },
    practitioner: {
      id: 1,
      firstName: 'Laura',
      lastName: 'Galiano',
      licenseNumber: null,
    },
    items: items.map(([itemId, performedOn]) => ({
      id: itemId,
      procedure: { id: 1, name: 'Limpieza' },
      unitPrice: 1,
      coveragePercentage: null,
      coverageAmount: null,
      performedOn,
    })),
    payments: [],
  })
  const plans = [
    plan(1, 'APPROVED', [
      [1, null],
      [2, '2026-12-24'],
    ]),
    plan(2, 'PENDING', [[3, null]]),
    plan(3, 'COMPLETED', [[4, '2026-12-24']]),
  ]

  it('has what is left of the approved plans', () => {
    expect(itemOptions(plans)).toEqual([
      { id: 1, label: 'Limpieza (presupuesto N.º 1)' },
    ])
  })

  it('has the one of the note, although it is done', () => {
    const current = {
      id: 4,
      treatmentPlanId: 3,
      procedure: { id: 1, name: 'Limpieza' },
    }
    expect(itemOptions(plans, current).map(({ id }) => id)).toEqual([1, 4])
  })
})
