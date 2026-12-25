import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { chairSchema, type DraftChair } from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/chairs'

const draft: DraftChair = {
  number: 1,
  location: 'Consultorio del frente',
  description: null,
}

const asChair = (body: unknown) => chairSchema.parse(body)
const asErrors = (body: unknown) =>
  z.object({ errors: z.record(z.string(), z.string()) }).parse(body).errors
const asMessage = (body: unknown) =>
  z.object({ message: z.string() }).parse(body).message

const post = (overrides: Record<string, unknown> = {}) =>
  request(app)
    .post(URL)
    .send({ ...draft, ...overrides })

const put = (id: number, overrides: Record<string, unknown> = {}) =>
  request(app)
    .put(`${URL}/${id}`)
    .send({ ...draft, ...overrides })

const createChair = async (overrides: Record<string, unknown> = {}) =>
  asChair((await post(overrides)).body)

describe('GET /api/chairs', () => {
  it('returns the chairs ordered by number', async () => {
    const second = await createChair({ number: 2 })
    const first = await createChair({ number: 1 })

    const response = await request(app).get(URL)

    expect(response.status).toBe(200)
    expect(chairSchema.array().parse(response.body)).toEqual([first, second])
  })
})

describe('GET /api/chairs/:id', () => {
  it('returns the chair', async () => {
    const created = await createChair()

    const response = await request(app).get(`${URL}/${created.id}`)

    expect(response.status).toBe(200)
    expect(asChair(response.body)).toEqual(created)
  })

  it.each(['999', 'abc'])('returns 404 when the id is "%s"', async (id) => {
    const response = await request(app).get(`${URL}/${id}`)

    expect(response.status).toBe(404)
    expect(asMessage(response.body)).toBe('Sillón no encontrado')
  })
})

describe('POST /api/chairs', () => {
  it('creates the chair', async () => {
    const response = await post()

    expect(response.status).toBe(201)
    expect(asChair(response.body)).toMatchObject(draft)
  })

  it('requires the number', async () => {
    const response = await request(app).post(URL).send({})

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      number: 'El número de sillón es obligatorio',
    })
  })

  it.each([0, -1, 1.5, 100])('rejects the number %s', async (number) => {
    const response = await post({ number })

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      number: 'El número de sillón tiene que ser entre 1 y 99',
    })
  })

  it('rejects a number that already exists', async () => {
    await createChair({ number: 1 })

    const response = await post({ number: 1 })

    expect(response.status).toBe(409)
    expect(asMessage(response.body)).toBe('Ya existe un sillón con ese número')
  })
})

describe('PUT /api/chairs/:id', () => {
  it('updates the chair keeping its number', async () => {
    const created = await createChair()

    const response = await put(created.id, { location: 'Fondo' })
    const stored = await request(app).get(`${URL}/${created.id}`)

    expect(response.status).toBe(200)
    expect(asChair(response.body)).toEqual({ ...created, location: 'Fondo' })
    expect(asChair(stored.body).location).toBe('Fondo')
  })

  it('rejects the number of another chair', async () => {
    await createChair({ number: 1 })
    const other = await createChair({ number: 2 })

    const response = await put(other.id, { number: 1 })

    expect(response.status).toBe(409)
  })

  it('returns 400 when the body is invalid', async () => {
    const created = await createChair()

    const response = await put(created.id, { number: null })

    expect(response.status).toBe(400)
  })

  it('returns 404 when the chair does not exist', async () => {
    const response = await put(999)

    expect(response.status).toBe(404)
  })
})

describe('chairs table', () => {
  it('rejects a number that is not positive', async () => {
    await expect(prisma.chair.create({ data: { number: 0 } })).rejects.toThrow(
      'chairs_number_positive_check',
    )
  })
})
