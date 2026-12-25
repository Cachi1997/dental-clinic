import { describe, expect, it } from 'vitest'
import {
  draftScheduleBlockSchema,
  isBlockedBy,
  newScheduleBlockSchema,
  repeatedTimes,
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

describe('newScheduleBlockSchema', () => {
  const problemOf = (days: number, repeatUntil: string | null) => {
    const { error } = newScheduleBlockSchema.safeParse({
      startsAt: at('2027-01-04T00:00'),
      endsAt: at(`2027-01-${String(4 + days).padStart(2, '0')}T00:00`),
      repeatUntil,
    })
    return error?.issues.map(({ path }) => path.join('.')) ?? []
  }

  it.each([
    ['nothing', 1, null],
    ['one week', 1, '2027-01-11'],
    ['a year', 1, '2028-01-04'],
    ['a block of a whole week', 7, '2027-02-01'],
  ])('accepts to repeat %s', (_, days, until) => {
    expect(problemOf(days, until)).toEqual([])
  })

  it.each([
    ['less than a week', 1, '2027-01-10'],
    ['more than a year', 1, '2028-01-05'],
    ['a block that would overlap itself', 8, '2027-02-01'],
  ])('rejects to repeat %s', (_, days, until) => {
    expect(problemOf(days, until)).toEqual(['repeatUntil'])
  })
})

describe('repeatedTimes', () => {
  const evening = {
    startsAt: '2027-01-08T00:00:00.000Z',
    endsAt: '2027-01-08T01:00:00.000Z',
  }

  it('returns only the block when it does not repeat', () => {
    expect(repeatedTimes({ ...evening, repeatUntil: null })).toEqual([evening])
  })

  // At 21:00 of the 7th it is already the 8th in UTC.
  it('counts the days of the clinic', () => {
    const times = (repeatUntil: string) =>
      repeatedTimes({ ...evening, repeatUntil }).map(({ endsAt }) => endsAt)

    expect(times('2027-01-20')).toHaveLength(2)
    expect(times('2027-01-21')).toEqual([
      '2027-01-08T01:00:00.000Z',
      '2027-01-15T01:00:00.000Z',
      '2027-01-22T01:00:00.000Z',
    ])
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
    seriesId: null,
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
