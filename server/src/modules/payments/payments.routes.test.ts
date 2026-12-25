import { beforeEach, describe, expect, it } from 'vitest'
import {
  addDays,
  planBalance,
  today,
  treatmentPlanSchema,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/treatment-plans'

const asPlan = (body: unknown) => treatmentPlanSchema.parse(body)

// Plan 1 is approved. The patient pays $ 30.000 of $ 35.000.
beforeEach(async () => {
  await prisma.insurer.create({
    data: { name: 'OSDE', insurancePlans: { create: { code: '310' } } },
  })
  await prisma.patient.create({
    data: {
      firstName: 'Ana',
      lastName: 'Pérez',
      documentType: 'DNI',
      documentNumber: '1',
      phone: '+5491112345678',
      searchText: 'ana perez',
    },
  })
  await prisma.practitioner.create({
    data: {
      firstName: 'Gabriel',
      lastName: 'Suárez',
      documentType: 'DNI',
      documentNumber: '1',
    },
  })
  await prisma.procedure.create({
    data: { name: 'Limpieza', price: 35000, durationMinutes: 30 },
  })
  await prisma.treatmentPlan.create({
    data: {
      patientId: 1,
      practitionerId: 1,
      createdOn: new Date(today()),
      status: 'APPROVED',
      approvedOn: new Date(today()),
      items: {
        create: {
          procedureId: 1,
          unitPrice: 35000,
          coverageAmount: 5000,
          insurancePlanId: 1,
        },
      },
    },
  })
})

const draft = { amount: 10000.5, method: 'CASH', paidOn: today() }

const post = (overrides: Record<string, unknown> = {}, planId = '1') =>
  request(app)
    .post(`${URL}/${planId}/payments`)
    .send({ ...draft, ...overrides })

const putVoid = (id: number | string, planId: number | string = 1) =>
  request(app).put(`${URL}/${planId}/payments/${id}/void`)

const putStatus = (status: string) =>
  request(app).put(`${URL}/1/status`).send({ status })

const getPlan = async () => asPlan((await request(app).get(`${URL}/1`)).body)

describe('POST /api/treatment-plans/:id/payments', () => {
  it('adds a payment and returns the plan with it', async () => {
    const response = await post()
    const plan = asPlan(response.body)

    expect(response.status).toBe(201)
    expect(plan.payments).toEqual([{ id: 1, ...draft, voidedOn: null }])
    expect(planBalance(plan)).toEqual({ paid: 10000.5, due: 19999.5 })
    expect(await getPlan()).toEqual(plan)
  })

  it('lists them by day', async () => {
    await post({ amount: 1000 })
    await post({ amount: 2000, paidOn: addDays(today(), -1) })

    const { payments } = await getPlan()

    expect(payments.map(({ amount }) => amount)).toEqual([2000, 1000])
  })

  it('accepts exactly what is due, and nothing more', async () => {
    const over = await post({ amount: 30000.01 })
    const exact = await post({ amount: 30000 })
    const extra = await post({ amount: 0.01 })

    expect(over.body).toEqual({
      errors: { amount: 'El monto es mayor que lo que falta pagar' },
    })
    expect(exact.status).toBe(201)
    expect(extra.status).toBe(400)
  })

  it('does not go over the balance with payments at the same time', async () => {
    const responses = await Promise.all(
      [1, 2, 3].map(() => post({ amount: 20000 })),
    )

    expect(responses.map(({ status }) => status).sort()).toEqual([
      201, 400, 400,
    ])
  })

  it.each([
    ['amount', { amount: 0 }],
    ['amount', { amount: -1 }],
    ['amount', { amount: 10.001 }],
    ['method', { method: 'CHECK' }],
    ['paidOn', { paidOn: addDays(today(), 1) }],
  ])('rejects a wrong %s', async (field, overrides) => {
    const response = await post(overrides)

    expect(response.status).toBe(400)
    expect(Object.keys((response.body as { errors: object }).errors)).toEqual([
      field,
    ])
  })

  it.each(['PENDING', 'REJECTED'])('rejects a plan %s', async (status) => {
    await putStatus('PENDING')
    await putStatus(status)

    expect((await post()).status).toBe(409)
  })

  it('accepts a completed plan', async () => {
    await prisma.treatmentPlan.update({
      where: { id: 1 },
      data: { status: 'COMPLETED', completedOn: new Date(today()) },
    })

    expect((await post()).status).toBe(201)
  })

  it.each(['99', 'abc'])('returns 404 for the plan %s', async (id) => {
    expect((await post({}, id)).status).toBe(404)
  })
})

describe('PUT /api/treatment-plans/:id/payments/:id/void', () => {
  it('keeps the payment, but it does not count', async () => {
    await post()

    const response = await putVoid(1)
    const plan = asPlan(response.body)
    const repeated = await putVoid(1)

    expect(response.status).toBe(200)
    expect(plan.payments).toEqual([{ id: 1, ...draft, voidedOn: today() }])
    expect(planBalance(plan).due).toBe(30000)
    expect(repeated.body).toEqual(plan)
  })

  it.each([
    ['99', 1],
    ['abc', 1],
    ['1', 99],
    ['1', 'abc'],
  ])('returns 404 for the payment %s of the plan %s', async (id, planId) => {
    await post()

    expect((await putVoid(id, planId)).status).toBe(404)
    expect((await getPlan()).payments[0]?.voidedOn).toBeNull()
  })
})

it('does not undo the approval of a plan with payments', async () => {
  await post()

  const withPayments = await putStatus('PENDING')
  await putVoid(1)
  const withoutPayments = await putStatus('PENDING')

  expect(withPayments.status).toBe(409)
  expect(withPayments.body).toEqual({
    message: 'El presupuesto tiene pagos. Anulalos antes de cambiarlo',
  })
  expect(withoutPayments.status).toBe(200)
})

it('checks the amount in the database too', async () => {
  await expect(
    prisma.payment.create({
      data: {
        treatmentPlanId: 1,
        amount: 0,
        method: 'CASH',
        paidOn: new Date(today()),
      },
    }),
  ).rejects.toThrow('payments_amount_check')
})
