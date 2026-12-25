import { expect, it, vi } from 'vitest'
import { Prisma } from '../generated/prisma/client'
import { retryIfCancelled } from './prisma-errors'

const errorWith = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('', { code, clientVersion: '' })

it('writes again when the database cancels it', async () => {
  const write = vi
    .fn<() => Promise<string>>()
    .mockRejectedValueOnce(errorWith('P2034'))
    .mockResolvedValue('done')

  await expect(retryIfCancelled(write)).resolves.toBe('done')
  expect(write).toHaveBeenCalledTimes(2)
})

it.each([
  ['does not repeat other errors', 'P2039', 1],
  ['stops after three times', 'P2034', 3],
])('%s', async (_, code, times) => {
  const error = errorWith(code)
  const write = vi.fn<() => Promise<string>>().mockRejectedValue(error)

  await expect(retryIfCancelled(write)).rejects.toBe(error)
  expect(write).toHaveBeenCalledTimes(times)
})
