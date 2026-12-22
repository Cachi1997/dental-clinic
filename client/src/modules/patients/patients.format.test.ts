import { describe, expect, it } from 'vitest'
import { formatDocument, formatPlan } from './patients.format'

describe('formatDocument', () => {
  it.each([
    ['DNI', '30123456', 'DNI 30.123.456'],
    ['DNI', '5123456', 'DNI 5.123.456'],
    ['PASSPORT', 'AAB123456', 'Pasaporte AAB123456'],
    ['LIBRETA', '1234567', 'Libreta 1234567'],
  ] as const)('formats a %s', (documentType, documentNumber, expected) => {
    expect(formatDocument({ documentType, documentNumber })).toBe(expected)
  })
})

describe('formatPlan', () => {
  it('shows the insurer and the plan code', () => {
    const insurancePlan = { code: '310', insurer: { id: 1, name: 'OSDE' } }

    expect(formatPlan({ insurancePlan })).toBe('OSDE 310')
  })

  it('shows a patient without a plan as private', () => {
    expect(formatPlan({ insurancePlan: null })).toBe('Particular')
  })
})
