import { expect, it } from 'vitest'
import { draftTreatmentPlanSchema, planTotals } from './treatment-plans'

const item = (
  unitPrice: number,
  coveragePercentage: number | null = null,
  coverageAmount: number | null = null,
) => ({ unitPrice, coveragePercentage, coverageAmount })

it('adds up the items', () => {
  expect(
    planTotals([item(48000, 30), item(48000, 30), item(35000, null, 5000)]),
  ).toEqual({ price: 131000, covered: 33800, patient: 97200 })
})

it('does not use what is left of one coverage for another item', () => {
  expect(planTotals([item(1000, null, 5000), item(2000)])).toEqual({
    price: 3000,
    covered: 1000,
    patient: 2000,
  })
})

it('adds up without remainders', () => {
  expect(planTotals([item(0.1), item(0.2)]).price).toBe(0.3)
  expect(planTotals([])).toEqual({ price: 0, covered: 0, patient: 0 })
})

it('requires at least one procedure', () => {
  const result = draftTreatmentPlanSchema.safeParse({
    patientId: 1,
    practitionerId: 1,
    procedures: [],
  })
  expect(result.error?.issues.map(({ message }) => message)).toEqual([
    'Elegí al menos una prestación',
  ])
})
