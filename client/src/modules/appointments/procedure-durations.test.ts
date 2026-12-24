import { expect, it } from 'vitest'
import type { Procedure } from '@dental-clinic/shared'
import { durationsWith } from './appointments.format'
import { sumDurations } from './procedure-durations'

const procedure = (id: number, durationMinutes: number): Procedure => ({
  id,
  name: `Prestación ${id}`,
  price: 0,
  durationMinutes,
  description: null,
  isActive: true,
})
const procedures = [procedure(1, 30), procedure(2, 45)]

it('multiplies each duration by its quantity', () => {
  const items = [
    { procedureId: 1, quantity: 1 },
    { procedureId: 2, quantity: 2 },
  ]
  expect(sumDurations(items, procedures)).toBe(120)
})

it('is 0 without procedures, or with a row that is still empty', () => {
  expect(sumDurations([], procedures)).toBe(0)
  expect(sumDurations([{ procedureId: 0, quantity: 1 }], procedures)).toBe(0)
})

it('offers the durations in use, in order and without repeating them', () => {
  expect(durationsWith()).toHaveLength(16)
  expect(durationsWith(undefined, 30)).toHaveLength(16)
  expect(durationsWith(300, 270).slice(-3)).toEqual([240, 270, 300])
})
