import { expect, it } from 'vitest'
import { formatBalance } from './insurer-payments.format'

const none = { count: 0, total: 0 }

it.each([
  [{ count: 1, total: 5000 }, none, 'Debe $ 5.000 por 1 trabajo'],
  [
    { count: 2, total: 5000 },
    { count: 1, total: 100 },
    'Debe $ 5.000 por 2 trabajos · $ 100 en diferencias de 1 trabajo',
  ],
  [none, { count: 3, total: 100 }, '$ 100 en diferencias de 3 trabajos'],
])('says what it owes', (waiting, disputed, text) => {
  const balance = formatBalance({ insurerId: 1, waiting, disputed })
  // The currency is followed by a space that does not break.
  expect(balance.replaceAll('\u00a0', ' ')).toBe(text)
})
