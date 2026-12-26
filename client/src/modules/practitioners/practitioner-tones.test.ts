import { describe, expect, it } from 'vitest'
import { toneOf } from './practitioner-tones'

const people = (...ids: number[]) => ids.map((id) => ({ id }))

describe('toneOf', () => {
  it('does not depend on the order of the list, nor on who is added', () => {
    const tone = toneOf(people(3, 1), 3)

    expect(toneOf(people(1, 3, 8), 3)).toEqual(tone)
    expect(toneOf(people(1, 3, 8), 1)).not.toEqual(tone)
  })

  it('gives a neutral one when there are no more, or it is unknown', () => {
    const all = people(1, 2, 3, 4, 5, 6)

    expect(new Set(all.map(({ id }) => toneOf(all, id).solid)).size).toBe(6)
    expect(toneOf(all, 6).solid).toBe('bg-muted')
    expect(toneOf(all, 9).solid).toBe('bg-muted')
  })
})
