import { describe, expect, it } from 'vitest'
import { clinicMoment, repeatedTimes } from '@dental-clinic/shared'
import {
  blockedMinutes,
  describeBlock,
  formatSeries,
  formatWhen,
  groupBySeries,
  touchesDay,
} from './schedule-blocks.format'

const range = (from: [string, string], to: [string, string]) => ({
  startsAt: clinicMoment(...from).toISOString(),
  endsAt: clinicMoment(...to).toISOString(),
})

const oneDay = range(['2026-12-25', '00:00'], ['2026-12-26', '00:00'])
const twoWeeks = range(['2027-01-04', '00:00'], ['2027-01-19', '00:00'])
const someHours = range(['2026-12-24', '14:00'], ['2026-12-24', '17:00'])

describe('formatWhen', () => {
  it.each([
    [oneDay, 'El 25/12/2026'],
    [twoWeeks, 'Del 04/01/2027 al 18/01/2027'],
    [someHours, 'El 24/12/2026, de 14:00 a 17:00'],
  ])('writes the days of %o', (block, text) => {
    expect(formatWhen(block)).toBe(text)
  })
})

describe('formatSeries', () => {
  it.each([
    [
      range(['2027-01-07', '14:00'], ['2027-01-07', '17:00']),
      '2027-01-28',
      'Todos los jueves hasta el 28/01/2027, de 14:00 a 17:00',
    ],
    [
      range(['2027-01-09', '00:00'], ['2027-01-10', '00:00']),
      '2027-01-30',
      'Todos los sábados hasta el 30/01/2027',
    ],
    [
      range(['2027-01-04', '00:00'], ['2027-01-07', '00:00']),
      '2027-01-25',
      'Todas las semanas, de lunes a miércoles, hasta el 27/01/2027',
    ],
  ])('writes the weeks of %o', (block, repeatUntil, text) => {
    expect(formatSeries(repeatedTimes({ ...block, repeatUntil }))).toBe(text)
  })
})

describe('groupBySeries', () => {
  it('puts the weeks of each series together', () => {
    const block = (id: number, seriesId: string | null) => ({
      id,
      seriesId,
      ...oneDay,
      practitioner: null,
      reason: null,
    })
    const groups = groupBySeries([
      block(1, 'a'),
      block(2, null),
      block(3, 'b'),
      block(4, 'a'),
      block(5, null),
    ])

    expect(groups.map((group) => group.map(({ id }) => id))).toEqual([
      [1, 4],
      [2],
      [3],
      [5],
    ])
  })
})

describe('describeBlock', () => {
  it('writes the owner, the hours and the reason', () => {
    const practitioner = { id: 1, firstName: 'Laura', lastName: 'Galiano' }

    expect(
      describeBlock({
        id: 1,
        seriesId: null,
        ...someHours,
        practitioner,
        reason: 'Curso',
      }),
    ).toBe('Galiano, Laura · de 14:00 a 17:00 · Curso')
    expect(
      describeBlock({
        id: 1,
        seriesId: null,
        ...oneDay,
        practitioner: null,
        reason: null,
      }),
    ).toBe('Todo el consultorio · todo el día')
  })
})

describe('touchesDay', () => {
  it.each([
    ['2027-01-03', false],
    ['2027-01-04', true],
    ['2027-01-18', true],
    // It ends at the midnight when this day starts.
    ['2027-01-19', false],
  ])('checks %s', (date, expected) => {
    expect(touchesDay(twoWeeks, date)).toBe(expected)
  })
})

describe('blockedMinutes', () => {
  it.each([
    ['some hours', someHours, '2026-12-24', { start: 840, end: 1020 }],
    ['a whole day', oneDay, '2026-12-25', { start: 0, end: 1440 }],
    ['the first day', twoWeeks, '2027-01-04', { start: 0, end: 1440 }],
    ['a day in the middle', twoWeeks, '2027-01-10', { start: 0, end: 1440 }],
    ['the last day', twoWeeks, '2027-01-18', { start: 0, end: 1440 }],
  ])('gives the time of %s', (_, block, date, expected) => {
    expect(blockedMinutes(block, date)).toEqual(expected)
  })
})
