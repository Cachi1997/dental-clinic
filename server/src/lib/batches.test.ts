import { describe, expect, it } from 'vitest'
import { readInBatches } from './batches'

const table = [1, 2, 4, 5, 9, 10].map((id) => ({ id }))

describe('readInBatches', () => {
  it.each([
    ['a last part that is not full', 4, [0, 5]],
    ['a last part that is full', 3, [0, 4, 10]],
    ['everything at once', 10, [0]],
  ])('reads each row once, with %s', async (_, take, expected) => {
    const starts: number[] = []

    const rows = await readInBatches((after, limit) => {
      starts.push(after)
      return Promise.resolve(
        table.filter(({ id }) => id > after).slice(0, limit),
      )
    }, take)

    expect(rows).toEqual(table)
    expect(starts).toEqual(expected)
  })
})
