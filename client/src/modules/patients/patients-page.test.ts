import { describe, expect, it } from 'vitest'
import type { Patient } from '@dental-clinic/shared'
import { formatCount, pageUrl, parsePage } from './patients-page'

describe('parsePage', () => {
  it.each([
    ['', 1],
    ['pagina=3', 3],
    ['pagina=0', 1],
    ['pagina=-2', 1],
    ['pagina=2.5', 1],
    ['pagina=dos', 1],
    ['pagina=99999999999', 1],
  ])('reads "%s" as %i', (query, page) => {
    expect(parsePage(new URLSearchParams(query))).toBe(page)
  })
})

describe('pageUrl', () => {
  it('keeps the search', () => {
    expect(pageUrl(new URLSearchParams('buscar=ana'), 2)).toBe(
      '?buscar=ana&pagina=2',
    )
  })

  it('leaves the first page without a number', () => {
    expect(pageUrl(new URLSearchParams('buscar=ana&pagina=2'), 1)).toBe(
      '?buscar=ana',
    )
  })
})

describe('formatCount', () => {
  const pageOf = (count: number, total: number, page = 1) => ({
    patients: Array.from({ length: count }, () => ({}) as Patient),
    total,
    page,
  })

  it.each([
    [pageOf(1, 1), '1 paciente'],
    [pageOf(20, 20), '20 pacientes'],
    [pageOf(20, 63, 2), '21 a 40 de 63 pacientes'],
    [pageOf(3, 63, 4), '61 a 63 de 63 pacientes'],
  ])('describes what is on the page', (data, expected) => {
    expect(formatCount(data)).toBe(expected)
  })
})
