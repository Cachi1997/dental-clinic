import { expect, it } from 'vitest'
import { clinicMoment } from '@dental-clinic/shared'
import {
  formatDuration,
  formatShortDay,
  nextStatuses,
} from './appointments.format'

it.each([
  [15, '15 minutos'],
  [45, '45 minutos'],
  [60, '1 hora'],
  [75, '1 h 15 min'],
  [120, '2 horas'],
])('formats %i minutes as %s', (minutes, text) => {
  expect(formatDuration(minutes)).toBe(text)
})

const CANCELLATIONS = ['CANCELLED_BY_PATIENT', 'CANCELLED_BY_OFFICE']

it.each([
  [
    'SCHEDULED',
    'in the past',
    '2026-12-21',
    ['ATTENDED', 'NO_SHOW', ...CANCELLATIONS],
  ],
  [
    'SCHEDULED',
    'today',
    '2026-12-22',
    ['ATTENDED', 'NO_SHOW', ...CANCELLATIONS],
  ],
  ['SCHEDULED', 'in the future', '2026-12-23', CANCELLATIONS],
  ['ATTENDED', 'in the past', '2026-12-21', ['SCHEDULED']],
  ['CANCELLED_BY_PATIENT', 'in the future', '2026-12-23', ['SCHEDULED']],
] as const)(
  'gives the next statuses of a %s one %s',
  (status, _, day, next) => {
    // Late at night, when it is already the next day in UTC.
    const startsAt = clinicMoment(day, '22:00').toISOString()

    expect(nextStatuses({ status, startsAt }, '2026-12-22')).toEqual(next)
  },
)

it('formats a day for the header of a column', () => {
  expect(formatShortDay('2027-01-02')).toBe('sáb 2')
})
