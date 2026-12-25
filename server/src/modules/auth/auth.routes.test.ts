import { beforeEach, describe, expect, it } from 'vitest'
import supertest from 'supertest'
import { sessionSchema } from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/auth'

const setup = {
  firstName: 'Laura',
  lastName: 'Galiano',
  documentType: 'DNI',
  documentNumber: '20.111.222',
  username: 'Laura',
  password: 'test-password-1',
}
const credentials = { username: 'laura', password: setup.password }

const asSession = (body: unknown) => sessionSchema.parse(body)

const post = (path: string, body: object) =>
  supertest(app).post(`${URL}/${path}`).send(body)

const cookieOf = (response: { headers: Record<string, unknown> }) =>
  String(response.headers['set-cookie'])

const getSession = async (cookie = '') =>
  asSession(
    (await supertest(app).get(`${URL}/session`).set('Cookie', cookie)).body,
  )

// Without the receptionist that the other tests use.
beforeEach(async () => {
  await prisma.user.deleteMany()
})

describe('POST /api/auth/setup', () => {
  it('creates the first user, who is a practitioner', async () => {
    expect(await getSession()).toEqual({ user: null, needsSetup: true })

    const response = await post('setup', setup)
    const { user } = asSession(response.body)

    expect(user).toMatchObject({
      username: 'laura',
      role: 'PRACTITIONER',
      firstName: 'Laura',
      practitionerId: 1,
    })
    expect(await getSession(cookieOf(response))).toEqual({
      user,
      needsSetup: false,
    })
  })

  it('uses the practitioner who has that document', async () => {
    await prisma.practitioner.create({
      data: {
        firstName: 'Laura Inés',
        lastName: 'Galiano',
        documentType: 'DNI',
        documentNumber: '20111222',
      },
    })

    const { user } = asSession((await post('setup', setup)).body)

    expect(user).toMatchObject({ firstName: 'Laura Inés', practitionerId: 1 })
    expect(await prisma.practitioner.count()).toBe(1)
  })

  it('works only once, also with two requests at the same time', async () => {
    const responses = await Promise.all([
      post('setup', setup),
      post('setup', { ...setup, username: 'other', documentNumber: '1' }),
    ])

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409])
    expect(await prisma.user.count()).toBe(1)
    expect((await getSession()).needsSetup).toBe(false)
  })

  it.each([
    ['password', { password: '1234567' }],
    ['password', { password: 'ñ'.repeat(37) }],
    ['username', { username: 'laura g' }],
    ['documentNumber', { documentNumber: 'abc' }],
  ])('rejects a wrong %s', async (field, overrides) => {
    const response = await post('setup', { ...setup, ...overrides })

    expect(response.status).toBe(400)
    expect(Object.keys((response.body as { errors: object }).errors)).toEqual([
      field,
    ])
  })
})

describe('with a user', () => {
  beforeEach(async () => {
    await post('setup', setup)
  })

  it('never stores or sends the password or the token', async () => {
    const response = await post('login', credentials)
    const user = await prisma.user.findFirstOrThrow()
    const sessions = await prisma.session.findMany()
    const token = /session=([^;]+)/.exec(cookieOf(response))![1]

    expect(user.passwordHash).toMatch(/^\$2/)
    expect(JSON.stringify(response.body)).not.toContain('ash')
    expect(sessions.map(({ tokenHash }) => tokenHash)).not.toContain(token)
  })

  it('logs in, writing the user in any case', async () => {
    const response = await post('login', { ...credentials, username: 'LAURA ' })

    expect(response.status).toBe(200)
    expect(cookieOf(response)).toMatch(/HttpOnly; SameSite=Lax/)
  })

  it('says the same for a wrong password, user or inactive user', async () => {
    const wrongPassword = await post('login', { ...credentials, password: 'x' })
    const wrongUser = await post('login', { ...credentials, username: 'nadie' })
    await prisma.user.updateMany({ data: { isActive: false } })
    const inactive = await post('login', credentials)

    for (const response of [wrongPassword, wrongUser, inactive]) {
      expect(response.status).toBe(401)
      expect(response.body).toEqual(wrongPassword.body)
      expect(response.headers['set-cookie']).toBeUndefined()
    }
    // The failures are kept between tests.
    await prisma.user.updateMany({ data: { isActive: true } })
    await post('login', credentials)
  })

  it('makes who fails many times wait', async () => {
    const username = 'somebody'
    const statuses = []
    for (let attempt = 0; attempt < 6; attempt++) {
      const { status } = await post('login', { username, password: 'x' })
      statuses.push(status)
    }

    expect(statuses).toEqual([401, 401, 401, 401, 401, 429])
    expect((await post('login', credentials)).status).toBe(200)
  })

  it('logs out, and the old cookie does not work any more', async () => {
    const cookie = cookieOf(await post('login', credentials))

    await supertest(app).post(`${URL}/logout`).set('Cookie', cookie)

    expect((await getSession(cookie)).user).toBeNull()
  })

  it.each([
    [
      'it expires',
      () => prisma.session.updateMany({ data: { expiresAt: new Date() } }),
    ],
    [
      'the user is deactivated',
      () => prisma.user.updateMany({ data: { isActive: false } }),
    ],
  ])('does not accept a session after %s', async (_when, change) => {
    const cookie = cookieOf(await post('login', credentials))
    await change()

    const response = await supertest(app)
      .get('/api/patients')
      .set('Cookie', cookie)

    expect(response.status).toBe(401)
  })

  it('changes the password and closes the other sessions', async () => {
    const old = cookieOf(await post('login', credentials))
    const cookie = cookieOf(await post('login', credentials))
    const put = (currentPassword: string) =>
      supertest(app)
        .put(`${URL}/password`)
        .set('Cookie', cookie)
        .send({ currentPassword, password: 'test-password-2' })

    const wrong = await put('other')
    const right = await put(credentials.password)

    expect(wrong.body).toEqual({
      errors: { currentPassword: 'La contraseña actual no es esa' },
    })
    expect(right.status).toBe(200)
    expect((await getSession(old)).user).toBeNull()
    expect((await getSession(cookieOf(right))).user).not.toBeNull()
    expect((await post('login', credentials)).status).toBe(401)
    const changed = { ...credentials, password: 'test-password-2' }
    expect((await post('login', changed)).status).toBe(200)
  })
})

it.each([
  'patients',
  'practitioners',
  'chairs',
  'appointments',
  'insurers',
  'insurers/1/plans',
  'opening-profiles',
  'procedures',
  'schedule-blocks',
  'treatment-plans',
  'users',
  'anything',
])('does not answer /api/%s without a session', async (path) => {
  const withoutCookie = await supertest(app).get(`/api/${path}`)
  const withOther = await supertest(app)
    .get(`/api/${path}`)
    .set('Cookie', 'session=other')

  expect(withoutCookie.status).toBe(401)
  expect(withOther.status).toBe(401)
})

it('does not let a session without a user in', async () => {
  expect((await request(app).get('/api/patients')).status).toBe(401)
})
