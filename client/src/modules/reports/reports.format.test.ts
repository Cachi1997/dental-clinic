import { describe, expect, it } from 'vitest'
import {
  formatAbsences,
  formatMonth,
  totalAppointments,
} from './reports.format'

const none = {
  SCHEDULED: 0,
  ATTENDED: 0,
  CANCELLED_BY_PATIENT: 0,
  CANCELLED_BY_OFFICE: 0,
  NO_SHOW: 0,
}

it('writes the month', () => {
  expect(formatMonth('2026-12')).toBe('diciembre de 2026')
  expect(formatMonth('2027-01')).toBe('enero de 2027')
})

it('adds the appointments of every status', () => {
  expect(
    totalAppointments({ ...none, ATTENDED: 3, NO_SHOW: 1, SCHEDULED: 2 }),
  ).toBe(6)
})

describe('formatAbsences', () => {
  it('leaves out the cancelled and the scheduled ones', () => {
    expect(
      formatAbsences({
        SCHEDULED: 5,
        ATTENDED: 6,
        CANCELLED_BY_PATIENT: 4,
        CANCELLED_BY_OFFICE: 3,
        NO_SHOW: 2,
      }),
    ).toMatch(/^25\s?%$/)
  })

  it('has nothing to say when nobody had to come', () => {
    expect(formatAbsences({ ...none, SCHEDULED: 5 })).toBeNull()
  })
})
