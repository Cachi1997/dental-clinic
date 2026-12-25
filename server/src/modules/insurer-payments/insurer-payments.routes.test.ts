import { beforeEach, describe, expect, it } from 'vitest'
import {
  addDays,
  auditPageSchema,
  insurerBalanceSchema,
  insurerClaimSchema,
  insurerPaymentSchema,
  today,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/insurers/1'
const DONE = '2026-03-10'
const day = (date: string) => new Date(date)

type Item = {
  // Percentage of $ 10.000,01.
  covers?: number
  amount?: number
  planId?: number
  performedOn?: string | null
}

const createItem = (
  { covers = 50, amount, planId = 1, performedOn = DONE }: Item = {},
  status: 'APPROVED' | 'COMPLETED' | 'VOIDED' = 'COMPLETED',
) =>
  prisma.treatmentPlan.create({
    data: {
      patientId: 1,
      practitionerId: 1,
      status,
      createdOn: day(DONE),
      approvedOn: day(DONE),
      completedOn: day(DONE),
      voidedOn: status === 'VOIDED' ? day(DONE) : null,
      items: {
        create: {
          procedureId: 1,
          unitPrice: 10000.01,
          coveragePercentage: amount === undefined ? covers : null,
          coverageAmount: amount,
          insurancePlanId: planId,
          performedOn: performedOn && day(performedOn),
        },
      },
    },
  })

// The session is of a receptionist. Insurer 1 has the plan 1, and insurer 2 the
// plan 2. Items 1 and 2 are of insurer 1, which covers $ 5.000 and $ 3.000.
beforeEach(async () => {
  for (const name of ['OSDE', 'Swiss Medical']) {
    await prisma.insurer.create({
      data: { name, insurancePlans: { create: { code: '310' } } },
    })
  }
  const person = {
    firstName: 'Ana',
    lastName: 'Pérez',
    documentType: 'DNI' as const,
    documentNumber: '1',
  }
  await prisma.patient.create({
    data: { ...person, phone: '+5491112345678', searchText: 'ana perez' },
  })
  await prisma.practitioner.create({ data: person })
  await prisma.procedure.create({
    data: { name: 'Limpieza', price: 10000.01, durationMinutes: 30 },
  })
  await createItem()
  await createItem({ amount: 3000 })
})

const line = (
  treatmentPlanItemId: number,
  amount: number,
  isFinal = false,
) => ({
  treatmentPlanItemId,
  amount,
  isFinal,
})

const pay = (
  items: ReturnType<typeof line>[],
  overrides: Record<string, unknown> = {},
  url = URL,
) =>
  request(app)
    .post(`${url}/payments`)
    .send({ paidOn: today(), items, ...overrides })

const putVoid = (id: number | string, url = URL) =>
  request(app).put(`${url}/payments/${id}/void`)

const getClaims = async (url = URL) => {
  const response = await request(app).get(`${url}/claims`)
  return insurerClaimSchema.array().parse(response.body)
}

// Id, what is covered, what was paid and if there is a difference.
const summary = async () =>
  (await getClaims()).map((claim) => [
    claim.treatmentPlanItemId,
    claim.covered,
    claim.paid,
    claim.isDisputed,
  ])

const getBalances = async () => {
  const response = await request(app).get('/api/insurers/balances')
  expect(response.status).toBe(200)
  return insurerBalanceSchema.array().parse(response.body)
}

describe('GET /api/insurers/:id/claims', () => {
  it('has the work that the insurer has to pay, with whose it is', async () => {
    const [claim] = await getClaims()

    expect(claim).toEqual({
      treatmentPlanItemId: 1,
      treatmentPlanId: 1,
      performedOn: DONE,
      procedure: { id: 1, name: 'Limpieza' },
      patient: { id: 1, firstName: 'Ana', lastName: 'Pérez' },
      insurancePlan: { id: 1, code: '310' },
      // The patient pays the $ 5.000,01 that are left.
      covered: 5000,
      paid: 0,
      isDisputed: false,
    })
  })

  it.each([
    ['is not done', () => createItem({ performedOn: null }, 'APPROVED')],
    ['was voided', () => createItem({}, 'VOIDED')],
    ['is covered at 0 %', () => createItem({ covers: 0 })],
    ['is of another insurer', () => createItem({ planId: 2 })],
  ])('does not have what %s', async (_name, create) => {
    await create()

    expect((await summary()).map(([id]) => id)).toEqual([1, 2])
  })

  it('has what is done of a plan that is not finished, oldest first', async () => {
    await createItem({ performedOn: '2026-01-05' }, 'APPROVED')

    expect((await summary()).map(([id]) => id)).toEqual([3, 1, 2])
  })

  it('covers the price at most', async () => {
    await createItem({ amount: 99999 })

    expect((await getClaims())[2].covered).toBe(10000.01)
  })

  it('stays with the insurer when the patient changes to another', async () => {
    await prisma.patient.update({
      where: { id: 1 },
      data: { insurancePlanId: 2, memberNumber: '123' },
    })

    expect(await getClaims()).toHaveLength(2)
    expect(await getClaims('/api/insurers/2')).toEqual([])
  })
})

describe('POST /api/insurers/:id/payments', () => {
  it('closes what is paid completely', async () => {
    const response = await pay([line(1, 5000), line(2, 3000)], {
      reference: ' 0001-234 ',
    })
    const payment = insurerPaymentSchema.parse(response.body)

    expect(response.status).toBe(201)
    expect(payment).toMatchObject({
      id: 1,
      paidOn: today(),
      reference: '0001-234',
      voidedOn: null,
      items: [
        { treatmentPlanItemId: 1, amount: 5000, isFinal: true },
        { treatmentPlanItemId: 2, amount: 3000, isFinal: true },
      ],
    })
    expect(await getClaims()).toEqual([])
    expect(await getBalances()).toEqual([])
  })

  it('leaves the difference of what is paid in part or rejected', async () => {
    await pay([line(1, 4000.5), line(2, 0)])

    expect(await summary()).toEqual([
      [1, 5000, 4000.5, true],
      [2, 3000, 0, true],
    ])
  })

  it('can pay the difference later', async () => {
    await pay([line(1, 4000.5)])
    const response = await pay([line(1, 999.5)])

    expect(response.status).toBe(201)
    expect(await summary()).toEqual([[2, 3000, 0, false]])
  })

  it('does not claim the difference if the clinic accepts it', async () => {
    await pay([line(1, 4000, true), line(2, 0, true)])

    expect(await getClaims()).toEqual([])
  })

  it('does not take more than what is left', async () => {
    await pay([line(1, 4000)])
    const response = await pay([line(2, 3000), line(1, 1000.01)])

    expect(response.status).toBe(400)
    expect(response.body).toEqual({
      errors: { 'items.1.amount': 'Es más de lo que falta pagar' },
    })
    expect(await prisma.insurerPayment.count()).toBe(1)
  })

  it('does not pay before the work was done', async () => {
    const response = await pay([line(1, 5000)], { paidOn: addDays(DONE, -1) })

    expect(response.status).toBe(400)
    expect(response.body).toHaveProperty('errors.paidOn')
    expect((await pay([line(1, 5000)], { paidOn: DONE })).status).toBe(201)
  })

  it.each([
    ['already closed', 1],
    ['of another insurer', 3],
    ['that does not exist', 99],
  ])('does not pay an item %s', async (_name, id) => {
    await createItem({ planId: 2 })
    await pay([line(1, 5000)])

    expect((await pay([line(id, 1)])).status).toBe(409)
    expect(await prisma.insurerPayment.count()).toBe(1)
  })

  it('does not pay twice with two payments at the same time', async () => {
    const responses = await Promise.all([
      pay([line(1, 5000), line(2, 3000)]),
      pay([line(2, 3000), line(1, 5000)]),
    ])

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409])
  })

  it.each([
    ['paidOn', { paidOn: addDays(today(), 1) }],
    ['items', { items: [] }],
    ['items', { items: [line(1, 1), line(1, 1)] }],
    ['items.0.amount', { items: [line(1, -1)] }],
    ['items.0.isFinal', { items: [{ ...line(1, 1), isFinal: 'no' }] }],
  ])('rejects a wrong %s', async (field, wrong) => {
    const response = await pay([], wrong)

    expect(response.status).toBe(400)
    expect(response.body).toHaveProperty(['errors', field])
  })

  it('returns 404 for an insurer that does not exist', async () => {
    expect((await pay([line(1, 1)], {}, '/api/insurers/99')).status).toBe(404)
  })
})

describe('GET /api/insurers/balances', () => {
  it('has what each insurer owes, and apart what it did not pay', async () => {
    await createItem({ planId: 2 })
    await pay([line(2, 1000)])

    expect(await getBalances()).toEqual([
      {
        insurerId: 1,
        waiting: { count: 1, total: 5000 },
        disputed: { count: 1, total: 2000 },
      },
      {
        insurerId: 2,
        waiting: { count: 1, total: 5000 },
        disputed: { count: 0, total: 0 },
      },
    ])
  })
})

describe('GET /api/insurers/:id/payments', () => {
  it('has the last ones first, only of that insurer', async () => {
    await pay([line(1, 1000)], { paidOn: '2026-04-01' })
    await pay([line(1, 1000)], { paidOn: '2026-05-01' })
    const response = await request(app).get(`${URL}/payments`)
    const other = await request(app).get('/api/insurers/2/payments')

    expect(
      insurerPaymentSchema
        .array()
        .parse(response.body)
        .map(({ id }) => id),
    ).toEqual([2, 1])
    expect(other.body).toEqual([])
  })

  it.each(['claims', 'payments'])(
    'returns 404 for the %s of nobody',
    async (list) => {
      expect((await request(app).get(`/api/insurers/99/${list}`)).status).toBe(
        404,
      )
      expect((await request(app).get(`/api/insurers/x/${list}`)).status).toBe(
        404,
      )
    },
  )
})

describe('PUT /api/insurers/:id/payments/:id/void', () => {
  it('leaves the work as it was before', async () => {
    await pay([line(1, 4000, true), line(2, 3000)])
    const response = await putVoid(1)

    expect(response.status).toBe(200)
    expect(insurerPaymentSchema.parse(response.body).voidedOn).toBe(today())
    expect(await summary()).toEqual([
      [1, 5000, 0, false],
      [2, 3000, 0, false],
    ])
  })

  it('starts with the last one of the same work', async () => {
    await pay([line(1, 4000)])
    await pay([line(1, 1000)])

    expect((await putVoid(1)).status).toBe(409)
    expect((await putVoid(2)).status).toBe(200)
    expect((await putVoid(1)).status).toBe(200)
  })

  it('returns 404 for a payment of another insurer', async () => {
    await pay([line(1, 5000)])

    expect((await putVoid(1, '/api/insurers/2')).status).toBe(404)
    expect((await putVoid(99)).status).toBe(404)
  })
})

describe('the work that an insurer has paid', () => {
  it('cannot be voided until the payment is', async () => {
    await pay([line(1, 5000)])
    const voidPlan = () => request(app).put('/api/treatment-plans/1/void')

    expect((await voidPlan()).status).toBe(409)
    await putVoid(1)
    expect((await voidPlan()).status).toBe(200)
  })

  it('cannot be undone from the clinical history', async () => {
    await prisma.user.update({
      where: { id: 1 },
      data: { role: 'PRACTITIONER', practitionerId: 1 },
    })
    await createItem({ performedOn: null }, 'APPROVED')
    const notes = '/api/patients/1/clinical-notes'
    const note = { description: 'Limpieza', treatmentPlanItemId: 3 }
    await request(app).post(notes).send(note)
    await pay([line(3, 5000)])
    const undo = () =>
      request(app)
        .post(`${notes}/1/corrections`)
        .send({
          ...note,
          treatmentPlanItemId: null,
          correctionReason: 'No se hizo',
        })

    const response = await undo()
    expect(response.status).toBe(400)
    expect(response.body).toHaveProperty('errors.treatmentPlanItemId')

    // After voiding it, the plan can be corrected, but not without the item.
    await putVoid(1)
    expect((await undo()).status).toBe(201)
    await request(app)
      .put('/api/treatment-plans/3/status')
      .send({ status: 'PENDING' })
    await prisma.procedure.create({
      data: { name: 'Consulta', price: 1, durationMinutes: 30 },
    })
    const revised = await request(app)
      .put('/api/treatment-plans/3')
      .send({
        practitionerId: 1,
        procedures: [{ procedureId: 2, quantity: 1 }],
      })
    expect(revised.status).toBe(409)
  })
})

it('says in the history of changes who paid what', async () => {
  await pay([line(1, 5000)])
  await prisma.user.update({
    where: { id: 1 },
    data: { role: 'PRACTITIONER', practitionerId: 1 },
  })
  const response = await request(app)
    .get('/api/audit-logs')
    .query({ table: 'insurer_payments', recordId: 1 })
  const { logs, names } = auditPageSchema.parse(response.body)

  expect(logs.map(({ tableName }) => tableName)).toEqual([
    'insurer_payment_items',
    'insurer_payments',
  ])
  expect(names.treatment_plan_item_id).toEqual({ 1: 'Limpieza de Pérez, Ana' })
  expect(names.insurer_id).toEqual({ 1: 'OSDE' })
})
