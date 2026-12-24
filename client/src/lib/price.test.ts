import { expect, it } from 'vitest'
import { formatPrice, parsePrice } from './price'

it.each([
  [25000, '$ 25.000'],
  [25000.5, '$ 25.000,50'],
  [0, '$ 0'],
])('formats %d', (price, text) => {
  // Intl puts a space that does not break lines after the sign.
  expect(formatPrice(price).replace(/\s/g, ' ')).toBe(text)
})

it.each([
  ['25000', 25000],
  ['25.000', 25000],
  ['1.250.000', 1250000],
  ['$ 25.000,50', 25000.5],
  ['25000,5', 25000.5],
  ['25000.50', 25000.5],
  [25000.5, 25000.5],
])('reads %j', (text, price) => {
  expect(parsePrice(text)).toBe(price)
})

it.each(['', 'gratis', '-5', '25.00.0', '1,234', '25.000.50'])(
  'does not accept %j',
  (text) => {
    expect(parsePrice(text)).toBeNaN()
  },
)
