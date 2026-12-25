import { beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import { userSchema } from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/users'

const asUser = (body: unknown) => userSchema.parse(body)

const createPractitioner = (firstName: string, documentNumber: string) =>
  prisma.practitioner.create({
    data: {
      firstName,
      lastName: 'Galiano',
      documentType: 'DNI',
      documentNumber,
    },
  })

// User 1, the one of the session, is made the practitioner 1.
beforeEach(async () => {
  await createPractitioner('Laura', '1')
  await createPractitioner('Gabriel', '2')
  await prisma.user.update({
    where: { id: 1 },
    data: { username: 'laura', role: 'PRACTITIONER', practitionerId: 1 },
  })
})

const receptionist = {
  username: 'Carla',
  role: 'RECEPTIONIST',
  practitionerId: null,
  firstName: 'Carla',
  lastName: 'Núñez',
  isActive: true,
  password: 'test-password-1',
}
const practitioner = {
  ...receptionist,
  username: 'gabriel',
  role: 'PRACTITIONER',
  practitionerId: 2,
}

const post = (body: object) => request(app).post(URL).send(body)
const put = (id: number | string, body: object) =>
  request(app).put(`${URL}/${id}`).send(body)

const logIn = (username: string, password = receptionist.password) =>
  supertest(app).post('/api/auth/login').send({ username, password })

describe('POST /api/users', () => {
  it('creates a receptionist, who can log in', async () => {
    const response = await post(receptionist)

    expect(response.status).toBe(201)
    expect(asUser(response.body)).toEqual({
      id: 2,
      username: 'carla',
      role: 'RECEPTIONIST',
      practitionerId: null,
      firstName: 'Carla',
      lastName: 'Núñez',
      isActive: true,
    })
    expect(response.body).not.toHaveProperty('passwordHash')
    expect((await logIn('carla')).status).toBe(200)
  })

  it('gives a practitioner the name of their record', async () => {
    expect(asUser((await post(practitioner)).body)).toMatchObject({
      firstName: 'Gabriel',
      lastName: 'Galiano',
      practitionerId: 2,
    })
  })

  it('rejects a taken username or practitioner', async () => {
    const username = await post({ ...receptionist, username: 'LAURA' })
    const taken = await post({ ...practitioner, practitionerId: 1 })

    expect(username.status).toBe(409)
    expect(taken.body).toEqual({
      errors: { practitionerId: 'Ese profesional ya tiene un usuario' },
    })
  })

  it.each([
    ['practitionerId', { ...practitioner, practitionerId: null }],
    ['practitionerId', { ...practitioner, practitionerId: 99 }],
    ['firstName', { ...receptionist, firstName: ' ' }],
    ['password', { ...receptionist, password: 'short' }],
    ['role', { ...receptionist, role: 'ADMIN' }],
  ])('rejects a wrong %s', async (field, body) => {
    const response = await post(body)

    expect(response.status).toBe(400)
    expect(Object.keys((response.body as { errors: object }).errors)).toEqual([
      field,
    ])
  })
})

describe('PUT /api/users/:id', () => {
  it('deactivates a user and closes their session', async () => {
    await post(receptionist)
    const cookie = String((await logIn('carla')).headers['set-cookie'])

    const response = await put(2, { ...receptionist, isActive: false })
    await put(2, receptionist)
    const patients = await supertest(app)
      .get('/api/patients')
      .set('Cookie', cookie)

    expect(asUser(response.body).isActive).toBe(false)
    expect(patients.status).toBe(401)
  })

  it.each([
    { ...practitioner, practitionerId: 1, isActive: false },
    { ...receptionist, username: 'laura' },
  ])('does not let anybody take away their own access', async (body) => {
    const response = await put(1, body)

    expect(response.status).toBe(400)
    expect((await request(app).get(URL)).status).toBe(200)
  })

  it.each(['99', 'abc'])('returns 404 for the user %s', async (id) => {
    expect((await put(id, receptionist)).status).toBe(404)
  })
})

describe('PUT /api/users/:id/password', () => {
  const reset = (id: number | string, password: string) =>
    request(app).put(`${URL}/${id}/password`).send({ password })

  it('gives a new password to who forgot it', async () => {
    await post(receptionist)

    const response = await reset(2, 'test-password-2')

    expect(response.status).toBe(204)
    expect((await logIn('carla')).status).toBe(401)
    expect((await logIn('carla', 'test-password-2')).status).toBe(200)
  })

  it('rejects a short password or an unknown user', async () => {
    expect((await reset(1, 'short')).status).toBe(400)
    expect((await reset(99, 'test-password-2')).status).toBe(404)
  })
})

it('is not for receptionists', async () => {
  await prisma.user.update({
    where: { id: 1 },
    data: { role: 'RECEPTIONIST', practitionerId: null },
  })

  const responses = await Promise.all([
    request(app).get(URL),
    post(receptionist),
    put(1, practitioner),
    request(app).put(`${URL}/1/password`).send({ password: 'test-password-2' }),
  ])

  expect(responses.map(({ status }) => status)).toEqual([403, 403, 403, 403])
})

it('updates the name when the one of the practitioner changes', async () => {
  await request(app).put('/api/practitioners/1').send({
    firstName: 'Laura Inés',
    lastName: 'Galiano',
    documentType: 'DNI',
    documentNumber: '1',
    isActive: true,
  })

  const user = await prisma.user.findUniqueOrThrow({ where: { id: 1 } })
  expect(user.firstName).toBe('Laura Inés')
})

it('requires in the database that only practitioners have a record', async () => {
  await expect(
    prisma.user.update({ where: { id: 1 }, data: { role: 'RECEPTIONIST' } }),
  ).rejects.toThrow('users_role_practitioner_check')
})
