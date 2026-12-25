import { beforeEach, describe, expect, it } from 'vitest'
import { coverageSchema } from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/insurers/1/plans/1/coverages'

const asCoverages = (body: unknown) => coverageSchema.array().parse(body)

const get = (url = URL) => request(app).get(url)
const put = (coverages: unknown, url = URL) =>
  request(app).put(url).send({ coverages })

const percentage = (procedureId: number, coveragePercentage: number) => ({
  procedureId,
  coveragePercentage,
  coverageAmount: null,
})
const amount = (procedureId: number, coverageAmount: number) => ({
  procedureId,
  coveragePercentage: null,
  coverageAmount,
})

// Every test starts with two insurers, a plan of the first one and two
// procedures: 1 is Obturación and 2 is Limpieza.
beforeEach(async () => {
  await prisma.insurer.create({ data: { name: 'OSDE', hasAgreement: true } })
  await prisma.insurer.create({ data: { name: 'IOMA', hasAgreement: true } })
  await prisma.insurancePlan.create({ data: { insurerId: 1, code: '310' } })
  for (const name of ['Obturación', 'Limpieza']) {
    await prisma.procedure.create({
      data: { name, price: 48000, durationMinutes: 30 },
    })
  }
})

describe('coverages of a plan', () => {
  it('start empty', async () => {
    const response = await get()

    expect(response.status).toBe(200)
    expect(response.body).toEqual([])
  })

  it('are saved as a percentage or an amount, and returned by name', async () => {
    const response = await put([percentage(1, 33.33), amount(2, 5000.5)])
    const stored = await get()

    expect(response.status).toBe(200)
    expect(asCoverages(response.body)).toEqual([
      {
        procedure: { id: 2, name: 'Limpieza' },
        coveragePercentage: null,
        coverageAmount: 5000.5,
      },
      {
        procedure: { id: 1, name: 'Obturación' },
        coveragePercentage: 33.33,
        coverageAmount: null,
      },
    ])
    expect(stored.body).toEqual(response.body)
  })

  it('are replaced: the ones left out are no longer covered', async () => {
    await put([percentage(1, 30), amount(2, 5000)])

    const response = await put([amount(1, 9000)])

    expect(asCoverages(response.body)).toEqual([
      {
        procedure: { id: 1, name: 'Obturación' },
        coveragePercentage: null,
        coverageAmount: 9000,
      },
    ])
  })

  it('stay the same when the new ones are not valid', async () => {
    await put([percentage(1, 30)])

    const invalid = await put([percentage(1, 101)])
    const unknown = await put([percentage(1, 50), percentage(99, 50)])

    expect(invalid.status).toBe(400)
    expect(unknown.status).toBe(400)
    expect(unknown.body).toEqual({
      errors: { coverages: 'Una de las prestaciones no existe' },
    })
    expect(asCoverages((await get()).body)).toMatchObject([
      { coveragePercentage: 30 },
    ])
  })

  it.each([
    '/api/insurers/1/plans/99/coverages',
    '/api/insurers/1/plans/abc/coverages',
    // The plan belongs to the other insurer.
    '/api/insurers/2/plans/1/coverages',
  ])('do not exist in %s', async (url) => {
    expect((await get(url)).status).toBe(404)
    expect((await put([], url)).status).toBe(404)
  })
})

describe('coverages table', () => {
  it.each([
    ['single_value', 30, 5000],
    ['single_value', null, null],
    ['percentage', 101, null],
    ['amount', null, 0],
  ])(
    'checks the %s, with %s and %s',
    async (name, coveragePercentage, coverageAmount) => {
      await expect(
        prisma.coverage.create({
          data: {
            insurancePlanId: 1,
            procedureId: 1,
            coveragePercentage,
            coverageAmount,
          },
        }),
      ).rejects.toThrow(`coverages_${name}_check`)
    },
  )
})
