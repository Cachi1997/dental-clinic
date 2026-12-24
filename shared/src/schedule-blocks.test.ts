import { describe, expect, it } from 'vitest'
import {
  draftScheduleBlockSchema,
  isBlockedBy,
  type ScheduleBlock,
} from './schedule-blocks'

const at = (value: string) => `${value}:00-03:00`

describe('draftScheduleBlockSchema', () => {
  it.each([
    ['one day', '2027-01-04T00:00', '2027-01-05T00:00'],
    ['several days', '2027-01-04T00:00', '2027-01-19T00:00'],
    ['some hours', '2027-01-07T14:00', '2027-01-07T17:00'],
  ])('accepts %s', (_, startsAt, endsAt) => {
    const { success } = draftScheduleBlockSchema.safeParse({
      startsAt: at(startsAt),
      endsAt: at(endsAt),
    })

    expect(success).toBe(true)
  })

  it.each([
    ['an end before the start', '2027-01-07T17:00', '2027-01-07T14:00'],
    ['no time at all', '2027-01-07T14:00', '2027-01-07T14:00'],
    ['minutes out of the steps', '2027-01-07T14:10', '2027-01-07T17:00'],
    ['hours of different days', '2027-01-04T14:00', '2027-01-06T17:00'],
  ])('rejects %s', (_, startsAt, endsAt) => {
    const { success } = draftScheduleBlockSchema.safeParse({
      startsAt: at(startsAt),
      endsAt: at(endsAt),
    })

    expect(success).toBe(false)
  })
})

describe('isBlockedBy', () => {
  const galiano = { id: 1, firstName: 'Laura', lastName: 'Galiano' }
  const medina = { id: 2, firstName: 'Pablo', lastName: 'Medina' }
  const range = (start: string, end: string) => ({
    startsAt: new Date(at(`2027-01-07T${start}`)).toISOString(),
    endsAt: new Date(at(`2027-01-07T${end}`)).toISOString(),
  })
  const block = (practitioner: ScheduleBlock['practitioner']) => ({
    id: 1,
    reason: null,
    practitioner,
    ...range('14:00', '17:00'),
  })

  it.each([
    ['before', '13:30', '14:00', false],
    ['at the start', '13:45', '14:15', true],
    ['inside', '15:00', '15:30', true],
    ['around', '13:00', '18:00', true],
    ['at the end', '16:45', '17:15', true],
    ['after', '17:00', '17:30', false],
  ])('checks an appointment %s', (_, start, end, expected) => {
    const appointment = { ...range(start, end), practitioner: galiano }

    expect(isBlockedBy(block(galiano), appointment)).toBe(expected)
    expect(isBlockedBy(block(null), appointment)).toBe(expected)
  })

  it('does not affect other practitioners', () => {
    const appointment = { ...range('15:00', '15:30'), practitioner: medina }

    expect(isBlockedBy(block(galiano), appointment)).toBe(false)
  })
})
