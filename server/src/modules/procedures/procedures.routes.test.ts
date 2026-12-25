import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { procedureSchema } from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/procedures'

const asProcedure = (body: unknown) => procedureSchema.parse(body)
const asErrors = (body: unknown) =>
  z.object({ errors: z.record(z.string(), z.string()) }).parse(body).errors

const cleaning = {
  name: 'Limpieza',
  price: 25000.5,
  durationMinutes: 30,
  description: null,
  isActive: true,
}

const post = (overrides: Record<string, unknown> = {}) =>
  request(app)
    .post(URL)
    .send({ ...cleaning, ...overrides })

const put = (id: number | string, overrides: Record<string, unknown> = {}) =>
  request(app)
    .put(`${URL}/${id}`)
    .send({ ...cleaning, ...overrides })

const createProcedure = async (overrides: Record<string, unknown> = {}) =>
  asProcedure((await post(overrides)).body)

describe('GET /api/procedures', () => {
  it('lists the active ones first, by name', async () => {
    await createProcedure({ name: 'Blanqueamiento', isActive: false })
    await createProcedure({ name: 'Limpieza' })
    await createProcedure({ name: 'Consulta' })

    const response = await request(app).get(URL)

    expect(
      procedureSchema
        .array()
        .parse(response.body)
        .map(({ name }) => name),
    ).toEqual(['Consulta', 'Limpieza', 'Blanqueamiento'])
  })

  it('returns one by its id', async () => {
    const procedure = await createProcedure()

    const response = await request(app).get(`${URL}/${procedure.id}`)

    expect(response.body).toEqual(procedure)
    expect((await request(app).get(`${URL}/999`)).status).toBe(404)
  })
})

describe('POST /api/procedures', () => {
  it('creates a procedure, keeping the cents', async () => {
    const response = await post()

    expect(response.status).toBe(201)
    expect(response.body).toEqual({ id: 1, ...cleaning })
  })

  it('accepts a free one', async () => {
    expect((await post({ price: 0 })).status).toBe(201)
  })

  it.each([
    ['name', ' '],
    ['price', -1],
    ['price', 10.555],
    ['price', '25000'],
    ['durationMinutes', 0],
    ['durationMinutes', 20],
  ])('rejects %s with the value %j', async (field, value) => {
    const response = await post({ [field]: value })

    expect(response.status).toBe(400)
    expect(Object.keys(asErrors(response.body))).toEqual([field])
  })

  it('rejects a repeated name, whatever its case', async () => {
    await createProcedure()

    const response = await post({ name: 'LIMPIEZA' })

    expect(response.status).toBe(409)
    expect(response.body).toEqual({
      message: 'Ya existe una prestación con ese nombre',
    })
  })
})

describe('PUT /api/procedures/:id', () => {
  it('changes the procedure', async () => {
    const { id } = await createProcedure()

    const response = await put(id, { price: 30000, isActive: false })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      id,
      ...cleaning,
      price: 30000,
      isActive: false,
    })
  })

  it('rejects the name of another one', async () => {
    await createProcedure()
    const { id } = await createProcedure({ name: 'Consulta' })

    expect((await put(id)).status).toBe(409)
  })

  it.each([999, 'abc'])('returns 404 for %s', async (id) => {
    expect((await put(id)).status).toBe(404)
  })
})

describe('procedures table', () => {
  it.each([
    ['price', { price: -1 }],
    ['duration', { durationMinutes: 0 }],
  ])('checks the %s', async (name, wrong) => {
    await expect(
      prisma.procedure.create({ data: { ...cleaning, ...wrong } }),
    ).rejects.toThrow(`procedures_${name}_check`)
  })
})
