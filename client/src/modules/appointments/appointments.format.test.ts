import { expect, it } from 'vitest'
import { formatDuration } from './appointments.format'

it.each([
  [15, '15 minutos'],
  [45, '45 minutos'],
  [60, '1 hora'],
  [75, '1 h 15 min'],
  [120, '2 horas'],
])('formats %i minutes as %s', (minutes, text) => {
  expect(formatDuration(minutes)).toBe(text)
})
