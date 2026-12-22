import { describe, expect, it } from 'vitest'
import { normalizePhone } from '@dental-clinic/shared'
import {
  formatAge,
  formatDocument,
  formatPhone,
  formatPlan,
} from './patients.format'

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

describe('formatPhone', () => {
  it.each([
    ['+5491155556666', '11 5555-6666'],
    ['+541144445555', '011 4444-5555'],
    ['+5493515556666', '3515556666'],
    ['+543514556666', '03514556666'],
    ['+59899123456', '+59899123456'],
  ])('shows %s in a way that can be saved again', (phone, expected) => {
    expect(formatPhone(phone)).toBe(expected)
    expect(normalizePhone(expected)).toBe(phone)
  })

  it('shows a phone saved before the format rule as it is', () => {
    expect(formatPhone('5555-6666')).toBe('5555-6666')
  })
})

describe('formatAge', () => {
  it.each([
    ['the day before the birthday', new Date(2026, 4, 9), '9 años'],
    ['on the birthday', new Date(2026, 4, 10), '10 años'],
    ['at the end of the birthday', new Date(2026, 4, 10, 23, 59), '10 años'],
    ['one year after the birth', new Date(2017, 4, 10), '1 año'],
    ['a birth date in the future', new Date(2015, 4, 10), null],
  ])('%s', (_case, today, expected) => {
    expect(formatAge('2016-05-10', today)).toBe(expected)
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
