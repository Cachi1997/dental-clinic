import { describe, expect, it } from 'vitest'
import { normalizePhone } from '@dental-clinic/shared'
import {
  formatAge,
  formatPhone,
  formatPlan,
  formatTimeSince,
  reminderUrl,
} from './patients.format'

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

describe('formatTimeSince', () => {
  it.each([
    ['2026-06-25', 'hace 6 meses'],
    ['2026-06-26', 'hace 5 meses'],
    ['2025-12-01', 'hace 12 meses'],
    ['2024-12-25', 'hace 2 años'],
    ['2023-12-26', 'hace 2 años'],
  ])('says how long ago %s was', (date, expected) => {
    expect(formatTimeSince(date, '2026-12-25')).toBe(expected)
  })
})

describe('reminderUrl', () => {
  const patient = {
    id: 1,
    firstName: 'Ana',
    lastName: 'Pérez',
    phone: '+5491155556666',
    guardian: null,
  }
  const messageOf = (url: string | null) =>
    new URL(url!).searchParams.get('text')

  it('writes to the patient, or to who takes care of them', () => {
    const url = reminderUrl(patient, 'Consultorio')

    expect(url).toMatch(/^https:\/\/wa\.me\/5491155556666\?text=Hola%2C%20Ana/)
    expect(
      messageOf(reminderUrl({ ...patient, guardian: 'Rosa' }, 'X')),
    ).toContain('que Ana no viene a control')
  })

  it.each([
    ['+541144445555', false],
    ['5555-6666', false],
    ['+59899123456', true],
  ])('for %s, that there is a link is %s', (phone, expected) => {
    expect(reminderUrl({ ...patient, phone }, 'X') !== null).toBe(expected)
  })
})
