import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  addDays,
  dayEnd,
  dayStart,
  scheduleBlockSchema,
  today,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/schedule-blocks'

const asBlock = (body: unknown) => scheduleBlockSchema.parse(body)
const asBlocks = (body: unknown) => scheduleBlockSchema.array().parse(body)
const asErrors = (body: unknown) =>
  z.object({ errors: z.record(z.string(), z.string()) }).parse(body).errors

// A whole Thursday, for the clinic.
const holiday = {
  startsAt: '2027-01-07T00:00:00-03:00',
  endsAt: '2027-01-08T00:00:00-03:00',
  reason: 'Feriado',
}

const post = (overrides: Record<string, unknown> = {}) =>
  request(app)
    .post(URL)
    .send({ ...holiday, ...overrides })

const createBlock = async (overrides: Record<string, unknown> = {}) =>
  asBlocks((await post(overrides)).body)[0]

const createPractitioner = () =>
  prisma.practitioner.create({
    data: {
      firstName: 'Laura',
      lastName: 'Galiano',
      documentType: 'DNI',
      documentNumber: '20111222',
    },
  })

describe('POST /api/schedule-blocks', () => {
  it('creates a block of the clinic', async () => {
    const response = await post({ reason: ' Feriado ' })

    expect(response.status).toBe(201)
    expect(response.body).toEqual([
      {
        id: 1,
        startsAt: '2027-01-07T03:00:00.000Z',
        endsAt: '2027-01-08T03:00:00.000Z',
        reason: 'Feriado',
        seriesId: null,
        practitioner: null,
      },
    ])
  })

  it('creates a block of a practitioner, without a reason', async () => {
    const { id } = await createPractitioner()

    const block = await createBlock({ practitionerId: id, reason: '' })

    expect(block).toMatchObject({
      reason: null,
      practitioner: { id, firstName: 'Laura', lastName: 'Galiano' },
    })
  })

  it('rejects a practitioner that does not exist', async () => {
    const response = await post({ practitionerId: 999 })

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      practitionerId: 'El profesional elegido no existe',
    })
  })

  it('reports the missing fields in Spanish', async () => {
    const response = await request(app).post(URL).send({})

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      startsAt: 'Indicá cuándo empieza el bloqueo',
      endsAt: 'Indicá cuándo termina el bloqueo',
    })
  })
})

describe('a block that repeats', () => {
  it('saves one for each week, until that day included', async () => {
    const response = await post({ repeatUntil: '2027-01-21' })
    const blocks = asBlocks(response.body)

    expect(response.status).toBe(201)
    expect(blocks.map(({ startsAt }) => startsAt)).toEqual([
      '2027-01-07T03:00:00.000Z',
      '2027-01-14T03:00:00.000Z',
      '2027-01-21T03:00:00.000Z',
    ])
    expect(blocks[0].seriesId).not.toBeNull()
    expect(new Set(blocks.map(({ seriesId }) => seriesId)).size).toBe(1)
  })

  it('rejects a repetition that never happens', async () => {
    const response = await post({ repeatUntil: '2027-01-13' })

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      repeatUntil: 'Tiene que ser por lo menos una semana después del bloqueo',
    })
    expect(await prisma.scheduleBlock.count()).toBe(0)
  })

  it('changes a single week, which leaves the series', async () => {
    const [first, second] = asBlocks(
      (await post({ repeatUntil: '2027-01-14' })).body,
    )

    const response = await request(app)
      .put(`${URL}/${first.id}`)
      .send({ ...holiday, reason: 'Otro' })

    expect(asBlock(response.body)).toEqual({
      ...first,
      reason: 'Otro',
      seriesId: null,
    })
    expect(
      asBlock((await request(app).get(`${URL}/${second.id}`)).body),
    ).toEqual(second)
  })

  it('removes the weeks that are left, and nothing else', async () => {
    const other = await createBlock()
    const start = addDays(today(), -7)
    const [past] = asBlocks(
      (
        await post({
          startsAt: dayStart(start).toISOString(),
          endsAt: dayEnd(start).toISOString(),
          repeatUntil: addDays(today(), 14),
        })
      ).body,
    )

    const url = `${URL}/series/${past.seriesId}`
    expect((await request(app).delete(url)).status).toBe(204)
    expect(
      await prisma.scheduleBlock.findMany({ orderBy: { id: 'asc' } }),
    ).toMatchObject([{ id: other.id }, { id: past.id }])
    expect((await request(app).delete(url)).status).toBe(404)
  })

  it('returns 404 for a series that is not one', async () => {
    expect((await request(app).delete(`${URL}/series/abc`)).status).toBe(404)
  })
})

describe('GET /api/schedule-blocks', () => {
  const list = async (query: Record<string, string>) => {
    const response = await request(app).get(URL).query(query)
    return asBlocks(response.body).map(({ id }) => id)
  }

  it('returns the ones that take some time of the days', async () => {
    const vacation = await createBlock({
      startsAt: '2027-01-04T00:00:00-03:00',
      endsAt: '2027-01-19T00:00:00-03:00',
    })
    const day = await createBlock()

    expect(await list({ from: '2027-01-03', to: '2027-01-03' })).toEqual([])
    expect(await list({ from: '2027-01-07', to: '2027-01-07' })).toEqual([
      vacation.id,
      day.id,
    ])
    // The holiday ends at the midnight when this day starts.
    expect(await list({ from: '2027-01-08', to: '2027-01-08' })).toEqual([
      vacation.id,
    ])
    expect(await list({ from: '2027-01-19' })).toEqual([])
    expect(await list({ from: '2027-01-01' })).toEqual([vacation.id, day.id])
  })

  it('requires the first day', async () => {
    const response = await request(app).get(URL)

    expect(response.status).toBe(400)
    expect(Object.keys(asErrors(response.body))).toEqual(['from'])
  })

  it('returns one by its id', async () => {
    const block = await createBlock()

    expect((await request(app).get(`${URL}/${block.id}`)).body).toEqual(block)
    expect((await request(app).get(`${URL}/999`)).status).toBe(404)
  })
})

describe('PUT /api/schedule-blocks/:id', () => {
  const put = (id: number | string, overrides: Record<string, unknown>) =>
    request(app)
      .put(`${URL}/${id}`)
      .send({ ...holiday, ...overrides })

  it('changes the block, also its owner', async () => {
    const { id: practitionerId } = await createPractitioner()
    const { id } = await createBlock()

    const response = await put(id, { practitionerId, reason: 'Curso' })

    expect(response.status).toBe(200)
    expect(asBlock(response.body)).toMatchObject({
      id,
      reason: 'Curso',
      practitioner: { id: practitionerId },
    })
  })

  it.each([999, 'abc'])('returns 404 for %s', async (id) => {
    expect((await put(id, {})).status).toBe(404)
  })
})

describe('DELETE /api/schedule-blocks/:id', () => {
  it('deletes only that block', async () => {
    const block = await createBlock()
    const other = await createBlock()

    const response = await request(app).delete(`${URL}/${block.id}`)

    expect(response.status).toBe(204)
    expect(await prisma.scheduleBlock.findMany()).toMatchObject([
      { id: other.id },
    ])
  })

  it.each([999, 'abc'])('returns 404 for %s', async (id) => {
    expect((await request(app).delete(`${URL}/${id}`)).status).toBe(404)
  })
})

describe('schedule_blocks table', () => {
  it('rejects a block that ends before it starts', async () => {
    await expect(
      prisma.scheduleBlock.create({
        data: { startsAt: holiday.endsAt, endsAt: holiday.startsAt },
      }),
    ).rejects.toThrow('schedule_blocks_ends_after_start_check')
  })
})
