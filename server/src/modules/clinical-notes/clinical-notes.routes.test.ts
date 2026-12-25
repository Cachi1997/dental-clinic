import { beforeEach, describe, expect, it } from 'vitest'
import {
  clinicalNoteSchema,
  teeth,
  today,
  treatmentPlanSchema,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/patients/1/clinical-notes'

const asNote = (body: unknown) => clinicalNoteSchema.parse(body)
const asNotes = (body: unknown) => clinicalNoteSchema.array().parse(body)

const createPlan = (patientId: number) =>
  prisma.treatmentPlan.create({
    data: {
      patientId,
      practitionerId: 1,
      createdOn: new Date(today()),
      status: 'APPROVED',
      approvedOn: new Date(today()),
      items: {
        create: [1, 2].map(() => ({ procedureId: 1, unitPrice: 48000 })),
      },
    },
  })

// The session is of practitioner 1. Plan 1 is of patient 1, with the items 1
// and 2, and plan 2 is of patient 2, with the items 3 and 4.
beforeEach(async () => {
  for (const documentNumber of ['1', '2']) {
    await prisma.patient.create({
      data: {
        firstName: 'Ana',
        lastName: 'Pérez',
        documentType: 'DNI',
        documentNumber,
        phone: '+5491112345678',
        searchText: 'ana perez',
      },
    })
    await prisma.practitioner.create({
      data: {
        firstName: `Laura ${documentNumber}`,
        lastName: 'Galiano',
        documentType: 'DNI',
        documentNumber,
      },
    })
  }
  await prisma.user.update({
    where: { id: 1 },
    data: { role: 'PRACTITIONER', practitionerId: 1 },
  })
  await prisma.procedure.create({
    data: { name: 'Obturación', price: 48000, durationMinutes: 30 },
  })
  await createPlan(1)
  await createPlan(2)
})

const draft = {
  description: 'Obturación con resina',
  toothCode: 26,
  instructions: 'No comer por dos horas',
  treatmentPlanItemId: null,
}

const post = (overrides: Record<string, unknown> = {}, url = URL) =>
  request(app)
    .post(url)
    .send({ ...draft, ...overrides })

const correct = (id: number, overrides: Record<string, unknown> = {}) =>
  post(
    { correctionReason: 'Era otra pieza', ...overrides },
    `${URL}/${id}/corrections`,
  )

const list = async () => asNotes((await request(app).get(URL)).body)

const getPlan = async (id = 1) =>
  treatmentPlanSchema.parse(
    (await request(app).get(`/api/treatment-plans/${id}`)).body,
  )

const errorFields = (body: unknown) =>
  Object.keys((body as { errors: object }).errors)

describe('POST /api/patients/:id/clinical-notes', () => {
  it('saves who writes it and when, whatever the body says', async () => {
    const before = Date.now()
    const response = await post({
      practitionerId: 2,
      recordedAt: '2020-01-01T10:00:00Z',
    })
    const note = asNote(response.body)

    expect(response.status).toBe(201)
    expect(note).toMatchObject({
      description: 'Obturación con resina',
      toothCode: 26,
      instructions: 'No comer por dos horas',
      practitioner: { id: 1, firstName: 'Laura 1' },
      treatmentPlanItem: null,
      correctionReason: null,
      previous: [],
    })
    // The clocks of the database and of the tests can differ a little.
    expect(Date.parse(note.recordedAt)).toBeGreaterThan(before - 5000)
  })

  it('needs only what was done', async () => {
    const response = await request(app)
      .post(URL)
      .send({ description: 'Control' })

    expect(response.status).toBe(201)
  })

  it.each([
    ['description', { description: ' ' }],
    ['toothCode', { toothCode: 19 }],
    ['treatmentPlanItemId', { treatmentPlanItemId: 99 }],
    // Of another patient.
    ['treatmentPlanItemId', { treatmentPlanItemId: 3 }],
  ])('rejects a wrong %s', async (field, overrides) => {
    const response = await post(overrides)

    expect(response.status).toBe(400)
    expect(errorFields(response.body)).toEqual([field])
    expect(await list()).toEqual([])
  })

  it.each([99, 'abc'])('returns 404 for the patient %s', async (id) => {
    const url = `/api/patients/${id}/clinical-notes`

    expect((await post({}, url)).status).toBe(404)
    expect((await request(app).get(url)).status).toBe(404)
  })
})

describe('with the item of a treatment plan', () => {
  it('marks it as done, and completes the plan with the last one', async () => {
    await post({ treatmentPlanItemId: 1 })
    const afterFirst = await getPlan()
    await post({ treatmentPlanItemId: 2 })
    const afterLast = await getPlan()

    expect(afterFirst.status).toBe('APPROVED')
    expect(afterFirst.items.map((item) => item.performedOn)).toEqual([
      today(),
      null,
    ])
    expect(afterLast).toMatchObject({
      status: 'COMPLETED',
      completedOn: today(),
    })
  })

  it('is done only once, also with two notes at the same time', async () => {
    const responses = await Promise.all([
      post({ treatmentPlanItemId: 1 }),
      post({ treatmentPlanItemId: 1 }),
    ])

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 400])
    expect(await list()).toHaveLength(1)
  })

  it('needs an approved plan', async () => {
    await request(app)
      .put('/api/treatment-plans/1/status')
      .send({ status: 'PENDING' })

    expect((await post({ treatmentPlanItemId: 1 })).status).toBe(400)
  })

  it('does not let the plan be undone or voided', async () => {
    await post({ treatmentPlanItemId: 1 })
    const undone = await request(app)
      .put('/api/treatment-plans/1/status')
      .send({ status: 'PENDING' })
    await post({ treatmentPlanItemId: 2 })
    const voided = await request(app).put('/api/treatment-plans/1/void')

    expect(undone.status).toBe(409)
    expect(voided.status).toBe(409)
  })

  it('moves to another item when it is corrected', async () => {
    await post({ treatmentPlanItemId: 1 })
    await post({ treatmentPlanItemId: 2 })

    const response = await correct(1, { treatmentPlanItemId: null })
    const plan = await getPlan()

    expect(response.status).toBe(201)
    expect(plan).toMatchObject({ status: 'APPROVED', completedOn: null })
    expect(plan.items.map((item) => item.performedOn)).toEqual([null, today()])
  })

  it('stays the same when the correction keeps it', async () => {
    await post({ treatmentPlanItemId: 1 })
    const before = await getPlan()

    await correct(1, { treatmentPlanItemId: 1 })

    expect(await getPlan()).toEqual(before)
  })

  it('undoes everything if the new item is not available', async () => {
    await post({ treatmentPlanItemId: 1 })
    const before = await getPlan()

    const response = await correct(1, { treatmentPlanItemId: 3 })

    expect(response.status).toBe(400)
    expect(await getPlan()).toEqual(before)
    expect((await list())[0]?.previous).toEqual([])
  })
})

describe('POST /api/patients/:id/clinical-notes/:id/corrections', () => {
  it('replaces the note, and keeps the old ones with who and why', async () => {
    await post()
    await prisma.user.update({ where: { id: 1 }, data: { practitionerId: 2 } })
    await correct(1, { toothCode: 27 })
    const response = await correct(2, {
      toothCode: 28,
      correctionReason: 'Otra vez',
    })
    const note = asNote(response.body)

    expect(note).toMatchObject({
      id: 3,
      toothCode: 28,
      practitioner: { id: 2 },
      correctionReason: 'Otra vez',
    })
    expect(
      note.previous.map(({ id, toothCode, practitioner }) => [
        id,
        toothCode,
        practitioner.id,
      ]),
    ).toEqual([
      [2, 27, 2],
      [1, 26, 1],
    ])
    expect(await list()).toEqual([note])
  })

  it('requires the reason', async () => {
    await post()

    const response = await correct(1, { correctionReason: '' })

    expect(errorFields(response.body)).toEqual(['correctionReason'])
  })

  it('corrects each note once, also at the same time', async () => {
    await post()

    const responses = await Promise.all([correct(1), correct(1)])

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409])
    expect((await correct(1)).status).toBe(409)
  })

  it('returns 404 for a note of another patient', async () => {
    await post({}, '/api/patients/2/clinical-notes')

    expect((await correct(1)).status).toBe(404)
  })
})

it('lists the last attention first, whenever it was corrected', async () => {
  await post({ description: 'Primera' })
  await post({ description: 'Segunda' })
  await correct(1, { description: 'Primera corregida' })

  expect((await list()).map(({ description }) => description)).toEqual([
    'Segunda',
    'Primera corregida',
  ])
})

it('is not for receptionists', async () => {
  await post()
  await prisma.user.update({
    where: { id: 1 },
    data: { role: 'RECEPTIONIST', practitionerId: null },
  })

  const responses = await Promise.all([
    request(app).get(URL),
    post(),
    correct(1),
  ])

  expect(responses.map(({ status }) => status)).toEqual([403, 403, 403])
  expect(JSON.stringify(responses[0].body)).not.toContain('resina')
})

describe('tables', () => {
  it('have the same teeth as the code', async () => {
    expect(await prisma.tooth.findMany({ orderBy: { code: 'asc' } })).toEqual(
      [...teeth].sort((a, b) => a.code - b.code),
    )
  })

  it('reject any change to a note', async () => {
    await post()

    await expect(
      prisma.clinicalNote.update({
        where: { id: 1 },
        data: { description: 'Otra cosa' },
      }),
    ).rejects.toThrow('clinical notes cannot be changed')
    await expect(
      prisma.clinicalNote.delete({ where: { id: 1 } }),
    ).rejects.toThrow('clinical notes cannot be changed')
  })
})
