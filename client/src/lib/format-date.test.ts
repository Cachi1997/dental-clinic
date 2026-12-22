import { expect, it } from 'vitest'
import { formatDate } from './format-date'

it('formats an API date as day/month/year', () => {
  expect(formatDate('2026-03-01')).toBe('01/03/2026')
})
