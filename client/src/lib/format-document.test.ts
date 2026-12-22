import { describe, expect, it } from 'vitest'
import { formatDocument } from './format-document'

describe('formatDocument', () => {
  it.each([
    ['DNI', '30123456', 'DNI 30.123.456'],
    ['DNI', '5123456', 'DNI 5.123.456'],
    ['PASSPORT', 'AAB123456', 'Pasaporte AAB123456'],
    ['LIBRETA', '1234567', 'Libreta 1234567'],
  ] as const)('formats a %s', (documentType, documentNumber, expected) => {
    expect(formatDocument({ documentType, documentNumber })).toBe(expected)
  })
})
