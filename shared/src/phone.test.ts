import { describe, expect, it } from 'vitest'
import { normalizePhone } from './phone'

describe('normalizePhone', () => {
  it.each([
    '11 5555-6666',
    '1155556666',
    '11 15 5555-6666',
    '(011) 15-5555-6666',
    '9 11 5555 6666',
    '54 9 11 5555-6666',
    '+54 9 11 5555-6666',
    '+54 11 15 5555-6666',
    '+5491155556666',
  ])('reads %s as a mobile', (text) => {
    expect(normalizePhone(text)).toBe('+5491155556666')
  })

  it.each(['011 4444-5555', '+54 11 4444-5555', '54 11 4444 5555'])(
    'reads %s as a landline',
    (text) => {
      expect(normalizePhone(text)).toBe('+541144445555')
    },
  )

  it.each([
    ['351 555-6666', '+5493515556666'],
    ['0351 15 555-6666', '+5493515556666'],
    ['0351 455-6666', '+543514556666'],
    ['2954 55-6666', '+5492954556666'],
    ['02954 15 55-6666', '+5492954556666'],
    // The digits 15 can also be part of the number itself.
    ['11 1555-6666', '+5491115556666'],
    ['351 155-6666', '+5493511556666'],
  ])('reads %s, whatever the length of the area code', (text, expected) => {
    expect(normalizePhone(text)).toBe(expected)
  })

  it('keeps a number from another country', () => {
    expect(normalizePhone('+598 99 123 456')).toBe('+59899123456')
  })

  it.each([
    ['without area code', '5555-6666'],
    ['with 15 and without area code', '15 5555-6666'],
    ['too long', '11 5555-66667'],
    ['with text', '11 5555-6666 (Laura)'],
    ['two numbers', '11 5555-6666 / 11 4444-5555'],
    ['an incomplete foreign number', '+598 99'],
    ['no digits', '-'],
  ])('rejects a number %s', (_case, text) => {
    expect(normalizePhone(text)).toBeNull()
  })
})
