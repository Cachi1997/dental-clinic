import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  practitionerSchema,
  type DraftPractitioner,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { request } from '../../test/request'

const URL = '/api/practitioners'

const draft: DraftPractitioner = {
  firstName: 'Gabriel',
  lastName: 'Suárez',
  documentType: 'DNI',
  documentNumber: '25123456',
  licenseNumber: 'MN 12345',
  isActive: true,
}

const asPractitioner = (body: unknown) => practitionerSchema.parse(body)
const asPractitioners = (body: unknown) =>
  practitionerSchema.array().parse(body)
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

const createPractitioner = async (overrides: Record<string, unknown> = {}) =>
  asPractitioner((await post(overrides)).body)

describe('GET /api/practitioners', () => {
  it('returns the practitioners ordered by last and first name', async () => {
    await createPractitioner({ lastName: 'Suárez', documentNumber: '1' })
    await createPractitioner({
      firstName: 'Marta',
      lastName: 'Alonso',
      documentNumber: '2',
    })
    await createPractitioner({
      firstName: 'Bruno',
      lastName: 'Alonso',
      documentNumber: '3',
    })

    const response = await request(app).get(URL)

    expect(response.status).toBe(200)
    expect(
      asPractitioners(response.body).map(({ firstName }) => firstName),
    ).toEqual(['Bruno', 'Marta', 'Gabriel'])
  })

  it('returns inactive practitioners only without the active filter', async () => {
    const active = await createPractitioner({ documentNumber: '1' })
    const inactive = await createPractitioner({
      documentNumber: '2',
      isActive: false,
    })

    const all = await request(app).get(URL)
    const activeOnly = await request(app).get(`${URL}?active=true`)

    expect(asPractitioners(all.body)).toEqual([active, inactive])
    expect(asPractitioners(activeOnly.body)).toEqual([active])
  })
})

describe('GET /api/practitioners/:id', () => {
  it('returns the practitioner', async () => {
    const created = await createPractitioner()

    const response = await request(app).get(`${URL}/${created.id}`)

    expect(response.status).toBe(200)
    expect(asPractitioner(response.body)).toEqual(created)
  })

  it.each(['999', 'abc'])('returns 404 when the id is "%s"', async (id) => {
    const response = await request(app).get(`${URL}/${id}`)

    expect(response.status).toBe(404)
    expect(asMessage(response.body)).toBe('Profesional no encontrado')
  })
})

describe('POST /api/practitioners', () => {
  it('creates the practitioner', async () => {
    const response = await post()

    expect(response.status).toBe(201)
    const { id, ...data } = asPractitioner(response.body)
    expect(id).toBeGreaterThan(0)
    expect(data).toEqual(draft)
  })

  it('does not require the license number', async () => {
    const created = await createPractitioner({ licenseNumber: '' })

    expect(created.licenseNumber).toBeNull()
  })

  it('reports the missing fields in Spanish', async () => {
    const response = await request(app).post(URL).send({})

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      firstName: 'El nombre es obligatorio',
      lastName: 'El apellido es obligatorio',
      documentType: 'Elegí un tipo de documento válido',
      documentNumber: 'El número de documento es obligatorio',
      isActive: 'Indicá si el profesional está activo',
    })
  })

  it('rejects a DNI with letters', async () => {
    const response = await post({ documentNumber: '25A123' })

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      documentNumber: 'El DNI solo puede tener números',
    })
  })

  it('rejects a document that already exists, written another way', async () => {
    await createPractitioner()

    const response = await post({ documentNumber: '25.123.456' })

    expect(response.status).toBe(409)
    expect(asMessage(response.body)).toBe(
      'Ya existe un profesional con ese documento',
    )
  })
})

describe('PUT /api/practitioners/:id', () => {
  it('deactivates the practitioner', async () => {
    const created = await createPractitioner()

    const response = await put(created.id, { isActive: false })
    const stored = await request(app).get(`${URL}/${created.id}`)

    expect(response.status).toBe(200)
    expect(asPractitioner(response.body)).toEqual({
      ...created,
      isActive: false,
    })
    expect(asPractitioner(stored.body).isActive).toBe(false)
  })

  it('rejects the document of another practitioner', async () => {
    await createPractitioner({ documentNumber: '1' })
    const other = await createPractitioner({ documentNumber: '2' })

    const response = await put(other.id, { documentNumber: '1' })

    expect(response.status).toBe(409)
  })

  it('returns 400 when the body is invalid', async () => {
    const created = await createPractitioner()

    const response = await put(created.id, { lastName: '' })

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      lastName: 'El apellido es obligatorio',
    })
  })

  it('returns 404 when the practitioner does not exist', async () => {
    const response = await put(999)

    expect(response.status).toBe(404)
  })
})

describe('DELETE /api/practitioners/:id', () => {
  it('does not exist, because practitioners are deactivated instead', async () => {
    const created = await createPractitioner()

    const response = await request(app).delete(`${URL}/${created.id}`)

    expect(response.status).toBe(404)
  })
})
