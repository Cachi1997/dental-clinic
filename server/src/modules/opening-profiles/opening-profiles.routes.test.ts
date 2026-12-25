import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  openingProfileSchema,
  weekdays,
  type OpeningRange,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/opening-profiles'

const morning: OpeningRange = { start: '09:00', end: '13:00' }
const afternoon: OpeningRange = { start: '17:00', end: '21:00' }
const summer = { startsOn: '2026-12-15', endsOn: '2027-02-28' }

// A week that only opens on Monday, at the given times.
const mondayWith = (...ranges: OpeningRange[]) =>
  weekdays.map((weekday) => ({
    weekday,
    ranges: weekday === 1 ? ranges : [],
  }))

const draft = {
  name: 'Verano',
  startsOn: null,
  endsOn: null,
  days: mondayWith(morning),
}

const asProfile = (body: unknown) => openingProfileSchema.parse(body)
const asErrors = (body: unknown) =>
  z.object({ errors: z.record(z.string(), z.string()) }).parse(body).errors
const asMessage = (body: unknown) =>
  z.object({ message: z.string() }).parse(body).message

const list = async () =>
  openingProfileSchema.array().parse((await request(app).get(URL)).body)

const post = (overrides: object = {}) =>
  request(app)
    .post(URL)
    .send({ ...draft, ...overrides })

const put = (id: number, overrides: object = {}) =>
  request(app)
    .put(`${URL}/${id}`)
    .send({ ...draft, ...overrides })

const setDefault = (id: number | string, isDefault: unknown) =>
  request(app).put(`${URL}/${id}/default`).send({ isDefault })
const makeDefault = (id: number | string) => setDefault(id, true)

const createPractitioner = (documentNumber = '20111222') =>
  prisma.practitioner.create({
    data: {
      firstName: 'Laura',
      lastName: 'Galiano',
      documentType: 'DNI',
      documentNumber,
    },
  })

const createProfile = async (overrides: object = {}) =>
  asProfile((await post(overrides)).body)

const createDefault = async (name = 'Habitual') => {
  const { id } = await createProfile({ name })
  return asProfile((await makeDefault(id)).body)
}

describe('GET /api/opening-profiles', () => {
  it('returns the default one first and the rest by name', async () => {
    const winter = await createProfile({ name: 'Invierno' })
    const august = await createProfile({ name: 'Agosto' })
    const usual = await createDefault()

    expect(await list()).toEqual([usual, august, winter])
  })
})

describe('POST /api/opening-profiles', () => {
  it('creates a profile that is not the default', async () => {
    const response = await post(summer)

    expect(response.status).toBe(201)
    expect(asProfile(response.body)).toMatchObject({
      ...draft,
      ...summer,
      isDefault: false,
    })
    expect(await list()).toEqual([response.body])
  })

  it('returns the ranges of a day ordered by time', async () => {
    const { days } = await createProfile({
      days: mondayWith(afternoon, morning),
    })

    expect(days).toEqual(mondayWith(morning, afternoon))
  })

  it.each(['', '   ', null])('requires the name: %j', async (name) => {
    const response = await post({ name })

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      name: 'El nombre es obligatorio',
    })
  })

  it('rejects the name of another profile, without case', async () => {
    await createProfile({ name: 'Verano' })

    const response = await post({ name: 'verano' })

    expect(response.status).toBe(409)
    expect(asErrors(response.body)).toEqual({
      name: 'Ya existe un perfil con ese nombre',
    })
  })

  it.each([
    ['only the start', { startsOn: '2026-12-15' }, 'endsOn'],
    ['only the end', { endsOn: '2026-12-15' }, 'startsOn'],
    [
      'the end before the start',
      { startsOn: '2026-12-15', endsOn: '2026-12-14' },
      'endsOn',
    ],
  ])('rejects %s', async (_, dates, field) => {
    const response = await post(dates)

    expect(response.status).toBe(400)
    expect(Object.keys(asErrors(response.body))).toEqual([field])
  })

  it.each([
    ['the last day of another', '2027-02-28', '2027-03-31', 409],
    ['the first day of another', '2026-11-01', '2026-12-15', 409],
    ['the day after another ends', '2027-03-01', '2027-03-31', 201],
    ['a single free day', '2026-12-14', '2026-12-14', 201],
  ])('with dates on %s', async (_, startsOn, endsOn, status) => {
    await createProfile(summer)

    const response = await post({ name: 'Otro', startsOn, endsOn })

    expect(response.status).toBe(status)
    if (status === 409) {
      expect(asErrors(response.body)).toHaveProperty('startsOn')
    }
  })

  it.each([
    ['without a start', { start: '', end: '13:00' }, 'start'],
    ['without an end', { start: '09:00', end: '' }, 'end'],
    ['outside the 15 minute steps', { start: '09:10', end: '13:00' }, 'start'],
    ['that ends before it starts', { start: '13:00', end: '09:00' }, 'end'],
    ['that ends when it starts', { start: '09:00', end: '09:00' }, 'end'],
  ])('rejects a range %s', async (_, range, field) => {
    const response = await post({ days: mondayWith(range) })

    expect(response.status).toBe(400)
    expect(Object.keys(asErrors(response.body))).toEqual([
      `days.0.ranges.0.${field}`,
    ])
  })

  it('rejects ranges of the same day that overlap', async () => {
    const response = await post({
      days: mondayWith(morning, { start: '12:45', end: '18:00' }),
    })

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      'days.0.ranges.1.start': 'Se superpone con otro horario del mismo día',
    })
  })

  it('rejects more than two ranges in a day', async () => {
    const response = await post({
      days: mondayWith(morning, { start: '14:00', end: '15:00' }, afternoon),
    })

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      'days.0.ranges': 'Se pueden cargar hasta 2 horarios por día',
    })
  })

  it.each([
    ['a day is missing', draft.days.slice(0, 6)],
    ['a day is repeated', [...draft.days.slice(0, 6), draft.days[0]]],
    ['there are no days', undefined],
  ])('requires the seven days when %s', async (_, days) => {
    const response = await post({ days })

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toHaveProperty('days')
  })
})

describe('PUT /api/opening-profiles/:id', () => {
  it('replaces the data and the ranges, and leaves the others alone', async () => {
    const other = await createProfile({ name: 'Invierno' })
    const { id } = await createProfile()

    const response = await put(id, {
      name: 'VERANO',
      ...summer,
      days: mondayWith(afternoon),
    })

    expect(response.status).toBe(200)
    expect(asProfile(response.body)).toEqual({
      id,
      practitionerId: null,
      name: 'VERANO',
      isDefault: false,
      ...summer,
      days: mondayWith(afternoon),
    })
    expect(await list()).toEqual([other, response.body])
  })

  it('keeps its own dates and name', async () => {
    const { id } = await createProfile(summer)

    expect((await put(id, summer)).status).toBe(200)
  })

  it('changes nothing when the dates belong to another profile', async () => {
    await createProfile(summer)
    const other = await createProfile({ name: 'Invierno' })

    const response = await put(other.id, {
      ...summer,
      name: 'Invierno',
      days: mondayWith(afternoon),
    })

    expect(response.status).toBe(409)
    expect(await list()).toContainEqual(other)
  })

  it('never mixes the ranges of two updates at the same time', async () => {
    const { id } = await createProfile()
    const weeks = [mondayWith(morning), mondayWith(afternoon)]

    const responses = await Promise.all(weeks.map((days) => put(id, { days })))
    const [stored] = await list()

    expect(responses.map(({ status }) => status)).toEqual([200, 200])
    expect(weeks).toContainEqual(stored.days)
  })

  it('keeps the default one without dates', async () => {
    const usual = await createDefault()

    const response = await put(usual.id, summer)

    expect(response.status).toBe(409)
    expect(asMessage(response.body)).toBe(
      'El perfil por defecto no puede tener fechas',
    )
    expect(await list()).toEqual([usual])
  })

  it('returns 404 when the profile does not exist', async () => {
    expect((await put(999)).status).toBe(404)
  })
})

describe('PUT /api/opening-profiles/:id/default', () => {
  const defaults = async () =>
    (await list()).filter(({ isDefault }) => isDefault)

  it('replaces the default profile', async () => {
    await createDefault()
    const winter = await createProfile({ name: 'Invierno' })

    const response = await makeDefault(winter.id)

    expect(response.status).toBe(200)
    expect(await defaults()).toEqual([{ ...winter, isDefault: true }])
  })

  it('accepts the one that already is the default', async () => {
    const usual = await createDefault()

    expect((await makeDefault(usual.id)).status).toBe(200)
    expect(await defaults()).toEqual([usual])
  })

  it('rejects a profile with dates', async () => {
    const usual = await createDefault()
    const { id } = await createProfile(summer)

    expect((await makeDefault(id)).status).toBe(409)
    expect(await defaults()).toEqual([usual])
  })

  it('cannot leave the clinic without a default', async () => {
    const usual = await createDefault()

    const response = await setDefault(usual.id, false)

    expect(response.status).toBe(409)
    expect(asMessage(response.body)).toBe(
      'El consultorio siempre necesita un perfil por defecto',
    )
    expect(await defaults()).toEqual([usual])
  })

  it('requires isDefault', async () => {
    const { id } = await createDefault()

    expect((await setDefault(id, undefined)).status).toBe(400)
  })

  it('leaves one default after two changes at the same time', async () => {
    await createDefault()
    const one = await createProfile({ name: 'Uno' })
    const other = await createProfile({ name: 'Otro' })

    const responses = await Promise.all([
      makeDefault(one.id),
      makeDefault(other.id),
    ])

    expect(responses.map(({ status }) => status)).toEqual([200, 200])
    expect(await defaults()).toHaveLength(1)
  })

  it.each(['999', 'abc'])('returns 404 when the id is "%s"', async (id) => {
    expect((await makeDefault(id)).status).toBe(404)
  })
})

describe('profiles of a practitioner', () => {
  it('uses the first one right away, and only the first', async () => {
    const usual = await createDefault()
    const { id: practitionerId } = await createPractitioner()

    const first = await createProfile({ practitionerId, name: 'Propio' })
    const second = await createProfile({ practitionerId, name: 'Otro' })

    expect(first).toMatchObject({ practitionerId, isDefault: true })
    expect(second).toMatchObject({ practitionerId, isDefault: false })
    expect(await list()).toContainEqual(usual)
  })

  it('does not make the first one the default when it has dates', async () => {
    const { id: practitionerId } = await createPractitioner()

    const profile = await createProfile({ practitionerId, ...summer })

    expect(profile.isDefault).toBe(false)
  })

  it('can repeat the name and the dates of other owners', async () => {
    const one = await createPractitioner('20111222')
    const other = await createPractitioner('20111333')
    const post201 = async (practitionerId: number | null) =>
      expect((await post({ practitionerId, ...summer })).status).toBe(201)

    await post201(null)
    await post201(one.id)
    await post201(other.id)
  })

  it('cannot repeat its own name or dates', async () => {
    const { id: practitionerId } = await createPractitioner()
    await createProfile({ practitionerId, ...summer })

    const sameName = await post({ practitionerId, name: 'VERANO' })
    const sameDates = await post({ practitionerId, name: 'Otro', ...summer })

    expect(asErrors(sameName.body)).toHaveProperty('name')
    expect(asErrors(sameDates.body)).toHaveProperty('startsOn')
  })

  it('changes its default without changing the one of the clinic', async () => {
    const usual = await createDefault()
    const { id: practitionerId } = await createPractitioner()
    const first = await createProfile({ practitionerId, name: 'Uno' })
    const second = await createProfile({ practitionerId, name: 'Dos' })

    await makeDefault(second.id)

    expect(await list()).toEqual(
      expect.arrayContaining([
        usual,
        { ...first, isDefault: false },
        { ...second, isDefault: true },
      ]),
    )
  })

  it('can stop having a default', async () => {
    const { id: practitionerId } = await createPractitioner()
    const profile = await createProfile({ practitionerId })

    const response = await setDefault(profile.id, false)

    expect(response.status).toBe(200)
    expect(await list()).toEqual([{ ...profile, isDefault: false }])
  })

  it('does not change its owner in an update', async () => {
    const { id: practitionerId } = await createPractitioner()
    const { id } = await createProfile({ practitionerId })

    const response = await put(id, { practitionerId: null })

    expect(asProfile(response.body).practitionerId).toBe(practitionerId)
  })

  it('rejects a practitioner that does not exist', async () => {
    const response = await post({ practitionerId: 999 })

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      practitionerId: 'El profesional elegido no existe',
    })
  })
})

describe('opening tables', () => {
  it('rejects a second default profile', async () => {
    await createDefault()

    await expect(
      prisma.openingProfile.create({ data: { name: 'Otro', isDefault: true } }),
    ).rejects.toThrow('single_default_excl')
  })

  it('rejects a default profile with dates', async () => {
    const date = new Date('2026-12-15')

    await expect(
      prisma.openingProfile.create({
        data: { name: 'Otro', isDefault: true, startsOn: date, endsOn: date },
      }),
    ).rejects.toThrow('default_without_dates_check')
  })

  it.each([
    [
      'a day that does not exist',
      { weekday: 8, startMinute: 540, endMinute: 600 },
      'weekday_check',
    ],
    [
      'an end before the start',
      { weekday: 2, startMinute: 600, endMinute: 540 },
      'minutes_check',
    ],
    [
      'an end after midnight',
      { weekday: 2, startMinute: 540, endMinute: 1441 },
      'minutes_check',
    ],
    [
      // The draft opens on Monday from 9 to 13.
      'an overlap in the same day',
      { weekday: 1, startMinute: 600, endMinute: 660 },
      'overlap_excl',
    ],
  ])('rejects %s', async (_, range, constraint) => {
    const { id } = await createProfile()

    await expect(
      prisma.openingRange.create({ data: { ...range, profileId: id } }),
    ).rejects.toThrow(constraint)
  })
})
