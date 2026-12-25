import { beforeEach, describe, expect, it } from 'vitest'
import { toothRecordSchema } from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/patients/1/tooth-records'

const healthy = {
  buccal: 'HEALTHY',
  lingual: 'HEALTHY',
  mesial: 'HEALTHY',
  distal: 'HEALTHY',
  occlusal: 'HEALTHY',
} as const

const draft = {
  toothCode: 26,
  condition: 'NATURAL',
  surfaces: { ...healthy, mesial: 'CARIES', occlusal: 'FILLED' },
  notes: 'Controlar en marzo',
}

const post = (records: unknown = [draft], url = URL) =>
  request(app).post(url).send({ records })

const asRecords = (body: unknown) => toothRecordSchema.array().parse(body)

const list = async (url = URL) => asRecords((await request(app).get(url)).body)

// The session is of practitioner 1.
beforeEach(async () => {
  const person = { lastName: 'Pérez', documentType: 'DNI' as const }
  await prisma.patient.createMany({
    data: ['1', '2'].map((documentNumber) => ({
      ...person,
      firstName: 'Ana',
      documentNumber,
      phone: '+5491112345678',
      searchText: 'ana perez',
    })),
  })
  await prisma.practitioner.create({
    data: { ...person, firstName: 'Laura', documentNumber: '1' },
  })
  await prisma.user.update({
    where: { id: 1 },
    data: { role: 'PRACTITIONER', practitionerId: 1 },
  })
})

describe('POST /api/patients/:id/tooth-records', () => {
  it('saves the state of a tooth with who marked it', async () => {
    const response = await post()

    expect(response.status).toBe(201)
    expect(asRecords(response.body)).toMatchObject([
      {
        ...draft,
        id: 1,
        practitioner: { id: 1, firstName: 'Laura', lastName: 'Pérez' },
      },
    ])
  })

  it('saves several teeth with the same moment', async () => {
    const response = await post([
      { toothCode: 11, condition: 'MISSING', surfaces: healthy },
      { toothCode: 55, condition: 'NATURAL', surfaces: healthy },
    ])
    const records = asRecords(response.body)

    expect(records.map(({ toothCode }) => toothCode)).toEqual([55, 11])
    expect(records[0]?.recordedAt).toBe(records[1]?.recordedAt)
    expect(records[0]?.notes).toBeNull()
  })

  it('keeps the records before, with the last one first', async () => {
    await post()
    await post([{ toothCode: 26, condition: 'CROWN', surfaces: healthy }])

    expect((await list()).map(({ condition }) => condition)).toEqual([
      'CROWN',
      'NATURAL',
    ])
  })

  it.each([
    ['no teeth', []],
    ['a code that does not exist', [{ ...draft, toothCode: 19 }]],
    ['a repeated tooth', [draft, draft]],
    ['an unknown condition', [{ ...draft, condition: 'BROKEN' }]],
    ['a missing surface', [{ ...draft, surfaces: { mesial: 'CARIES' } }]],
    ['caries in a crown', [{ ...draft, condition: 'CROWN' }]],
    // The first one is right, but nothing is saved.
    ['one wrong tooth', [draft, { ...draft, toothCode: 99 }]],
  ])('rejects %s', async (_name, records) => {
    const response = await post(records)

    expect(response.status).toBe(400)
    expect(await list()).toEqual([])
  })

  it.each([99, 'abc'])('returns 404 for the patient %s', async (id) => {
    const url = `/api/patients/${id}/tooth-records`

    expect((await post([draft], url)).status).toBe(404)
    expect((await request(app).get(url)).status).toBe(404)
  })
})

it('returns only the records of the patient', async () => {
  await post()

  expect(await list('/api/patients/2/tooth-records')).toEqual([])
})

it('is not for receptionists', async () => {
  await prisma.user.update({
    where: { id: 1 },
    data: { role: 'RECEPTIONIST', practitionerId: null },
  })

  expect((await request(app).get(URL)).status).toBe(403)
  expect((await post()).status).toBe(403)
})

describe('the table', () => {
  it('rejects any change to a record', async () => {
    await post()
    const where = { id: 1 }
    const message = 'tooth records cannot be changed'

    await expect(
      prisma.toothRecord.update({ where, data: { notes: null } }),
    ).rejects.toThrow(message)
    await expect(prisma.toothRecord.delete({ where })).rejects.toThrow(message)
  })

  it('rejects marked surfaces in a tooth that is not natural', async () => {
    await expect(
      prisma.toothRecord.create({
        data: {
          patientId: 1,
          practitionerId: 1,
          toothCode: 26,
          condition: 'MISSING',
          ...healthy,
          mesial: 'CARIES',
        },
      }),
    ).rejects.toThrow('tooth_records_surfaces_check')
  })
})
