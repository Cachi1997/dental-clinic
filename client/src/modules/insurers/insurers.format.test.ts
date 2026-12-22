import { expect, it } from 'vitest'
import { formatAgreement } from './insurers.format'

it.each([
  [true, '2026-03-01', 'Con convenio desde el 01/03/2026'],
  [true, null, 'Con convenio'],
  // The date is kept when an agreement ends, but it no longer applies.
  [false, '2026-03-01', 'Sin convenio'],
])('formats %s and %s as "%s"', (hasAgreement, agreementSince, expected) => {
  expect(formatAgreement({ hasAgreement, agreementSince })).toBe(expected)
})
