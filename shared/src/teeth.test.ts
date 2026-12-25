import { expect, it } from 'vitest'
import { teeth } from './teeth'

it('has the 52 FDI codes', () => {
  expect(teeth).toHaveLength(52)
  expect(new Set(teeth.map(({ code }) => code)).size).toBe(52)
})

it.each([
  [11, 'Incisivo central superior derecho'],
  [26, 'Primer molar superior izquierdo'],
  [38, 'Tercer molar inferior izquierdo'],
  [55, 'Segundo molar superior derecho'],
  [84, 'Primer molar inferior derecho'],
])('calls %i the %s', (code, name) => {
  expect(teeth.find((tooth) => tooth.code === code)?.name).toBe(name)
})
