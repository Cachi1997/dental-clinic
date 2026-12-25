import { expect, it } from 'vitest'
import { prisma } from './prisma'

// Reading with Prisma is not enough: writing and reading with the same mistake
// gives the right answer.
it('stores the moments as they are, whatever the time zone of the server', async () => {
  const startsAt = new Date('2027-01-04T12:00:00.000Z')
  await prisma.scheduleBlock.create({
    data: { startsAt, endsAt: new Date('2027-01-04T15:00:00.000Z') },
  })

  const rows = await prisma.$queryRaw<{ seconds: number }[]>`
    SELECT extract(epoch FROM starts_at)::int AS seconds FROM schedule_blocks`

  expect(rows).toEqual([{ seconds: startsAt.getTime() / 1000 }])
})
