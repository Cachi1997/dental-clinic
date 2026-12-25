import { beforeEach, describe, expect, it } from 'vitest'
import {
  patientCoveragesSchema,
  planBalance,
  totalDebt,
  today,
  treatmentPlanSchema,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/treatment-plans'

const asPlan = (body: unknown) => treatmentPlanSchema.parse(body)
const asPlans = (body: unknown) => treatmentPlanSchema.array().parse(body)

const createPatient = (documentNumber: string, insurancePlanId?: number) =>
  prisma.patient.create({
    data: {
      firstName: 'Ana',
      lastName: 'Pérez',
      documentType: 'DNI',
      documentNumber,
      phone: '+5491112345678',
      searchText: 'ana perez',
      insurancePlanId,
      memberNumber: insurancePlanId ? '123' : null,
    },
  })

// Patient 1 has the plan 310 of OSDE, and patient 2 has no plan. The plan
// covers 30 % of procedure 1 (Obturación), $ 5.000 of procedure 2 (Limpieza)
// and nothing of procedure 3 (Blanqueamiento).
beforeEach(async () => {
  await prisma.insurer.create({
    data: {
      name: 'OSDE',
      hasAgreement: true,
      insurancePlans: { create: { code: '310' } },
    },
  })
  await createPatient('1', 1)
  await createPatient('2')
  await prisma.practitioner.create({
    data: {
      firstName: 'Gabriel',
      lastName: 'Suárez',
      documentType: 'DNI',
      documentNumber: '1',
      licenseNumber: 'MN 12345',
    },
  })
  for (const [name, price] of [
    ['Obturación', 48000],
    ['Limpieza', 35000],
    ['Blanqueamiento', 140000.5],
  ] as const) {
    await prisma.procedure.create({
      data: { name, price, durationMinutes: 30 },
    })
  }
  await prisma.coverage.createMany({
    data: [
      { insurancePlanId: 1, procedureId: 1, coveragePercentage: 30 },
      { insurancePlanId: 1, procedureId: 2, coverageAmount: 5000 },
    ],
  })
})

const draft = {
  patientId: 1,
  practitionerId: 1,
  procedures: [
    { procedureId: 1, quantity: 2 },
    { procedureId: 2, quantity: 1 },
    { procedureId: 3, quantity: 1 },
  ],
}

const post = (overrides: Record<string, unknown> = {}) =>
  request(app)
    .post(URL)
    .send({ ...draft, ...overrides })

const createPlan = async (overrides: Record<string, unknown> = {}) =>
  asPlan((await post(overrides)).body)

const putStatus = (id: number | string, status: string) =>
  request(app).put(`${URL}/${id}/status`).send({ status })

const get = async (id: number) =>
  asPlan((await request(app).get(`${URL}/${id}`)).body)

// Name, price, percentage and amount of each item.
const summary = ({ items }: { items: ReturnType<typeof asPlan>['items'] }) =>
  items.map((item) => [
    item.procedure.name,
    item.unitPrice,
    item.coveragePercentage,
    item.coverageAmount,
  ])

describe('POST /api/treatment-plans', () => {
  it('creates a pending plan, with an item for each unit', async () => {
    const response = await post()
    const plan = asPlan(response.body)

    expect(response.status).toBe(201)
    expect(plan).toMatchObject({
      id: 1,
      status: 'PENDING',
      createdOn: today(),
      approvedOn: null,
      rejectedOn: null,
      completedOn: null,
      voidedOn: null,
      patient: { id: 1, firstName: 'Ana', lastName: 'Pérez' },
      practitioner: {
        id: 1,
        firstName: 'Gabriel',
        lastName: 'Suárez',
        licenseNumber: 'MN 12345',
      },
    })
    expect(summary(plan)).toEqual([
      ['Obturación', 48000, 30, null],
      ['Obturación', 48000, 30, null],
      ['Limpieza', 35000, null, 5000],
      ['Blanqueamiento', 140000.5, null, null],
    ])
    expect(await get(plan.id)).toEqual(plan)
  })

  it('has no coverage without a plan or without an agreement', async () => {
    const procedures = [{ procedureId: 1, quantity: 1 }]
    const withoutPlan = await createPlan({ patientId: 2, procedures })
    await prisma.insurer.update({
      where: { id: 1 },
      data: { hasAgreement: false },
    })
    const withoutAgreement = await createPlan({ procedures })

    expect(summary(withoutPlan)).toEqual([['Obturación', 48000, null, null]])
    expect(summary(withoutAgreement)).toEqual([
      ['Obturación', 48000, null, null],
    ])
  })

  it('remembers which insurance covers it, if the patient changes', async () => {
    const { id } = await createPlan()
    await prisma.patient.update({
      where: { id: 1 },
      data: { insurancePlanId: null },
    })
    const items = await prisma.treatmentPlanItem.findMany({
      where: { treatmentPlanId: id },
      orderBy: { id: 'asc' },
    })

    // The last one is not covered.
    expect(items.map(({ insurancePlanId }) => insurancePlanId)).toEqual([
      1,
      1,
      1,
      null,
    ])
  })

  it('ignores a price sent in the body', async () => {
    const plan = await createPlan({
      procedures: [{ procedureId: 1, quantity: 1, unitPrice: 1 }],
    })

    expect(plan.items[0]?.unitPrice).toBe(48000)
  })

  it.each([
    ['patientId', { patientId: 99 }],
    ['practitionerId', { practitionerId: 99 }],
    ['procedures', { procedures: [] }],
    ['procedures', { procedures: [{ procedureId: 99, quantity: 1 }] }],
  ])('rejects a wrong %s', async (field, overrides) => {
    const response = await post(overrides)

    expect(response.status).toBe(400)
    expect(Object.keys((response.body as { errors: object }).errors)).toEqual([
      field,
    ])
    expect(await prisma.treatmentPlan.count()).toBe(0)
  })

  it('rejects an inactive practitioner or procedure', async () => {
    await prisma.procedure.update({
      where: { id: 3 },
      data: { isActive: false },
    })
    const procedure = await post()
    await prisma.practitioner.update({
      where: { id: 1 },
      data: { isActive: false },
    })
    const practitioner = await post()

    expect(procedure.body).toEqual({
      errors: { procedures: 'Elegiste una prestación que no está activa' },
    })
    expect(practitioner.body).toEqual({
      errors: { practitionerId: 'El profesional elegido no está activo' },
    })
  })
})

it('keeps its prices and coverages when the current ones change', async () => {
  const plan = await createPlan()

  await prisma.procedure.updateMany({ data: { price: 99999 } })
  await prisma.coverage.deleteMany()
  await prisma.patient.update({
    where: { id: 1 },
    data: { insurancePlanId: null },
  })

  expect(await get(plan.id)).toEqual(plan)
})

describe('GET /api/treatment-plans', () => {
  it('lists the newest first, also of a single patient', async () => {
    await createPlan()
    await createPlan({ patientId: 2 })
    await createPlan()

    const all = await request(app).get(URL)
    const ofPatient = await request(app).get(URL).query({ patientId: 1 })

    expect(asPlans(all.body).map(({ id }) => id)).toEqual([3, 2, 1])
    expect(asPlans(ofPatient.body).map(({ id }) => id)).toEqual([3, 1])
  })

  it('rejects a patient that is not an id', async () => {
    const response = await request(app).get(URL).query({ patientId: 'abc' })

    expect(response.status).toBe(400)
  })

  it.each(['99', 'abc'])('returns 404 for the plan %s', async (id) => {
    expect((await request(app).get(`${URL}/${id}`)).status).toBe(404)
  })
})

describe('PUT /api/treatment-plans/:id', () => {
  const put = (id: number | string, overrides: Record<string, unknown> = {}) =>
    request(app)
      .put(`${URL}/${id}`)
      .send({
        practitionerId: draft.practitionerId,
        procedures: draft.procedures,
        ...overrides,
      })

  it('keeps the price of what stays, and adds with the current one', async () => {
    const plan = await createPlan()
    await prisma.procedure.updateMany({ data: { price: 99999 } })
    await prisma.coverage.deleteMany({ where: { procedureId: 1 } })

    const response = await put(plan.id, {
      procedures: [
        { procedureId: 1, quantity: 3 },
        { procedureId: 2, quantity: 2 },
      ],
    })
    const revised = asPlan(response.body)

    expect(response.status).toBe(200)
    expect(summary(revised)).toEqual([
      ['Obturación', 48000, 30, null],
      ['Obturación', 48000, 30, null],
      ['Limpieza', 35000, null, 5000],
      ['Obturación', 99999, null, null],
      ['Limpieza', 99999, null, 5000],
    ])
    expect(await get(plan.id)).toEqual(revised)
  })

  it('changes nothing when the same is sent', async () => {
    const plan = await createPlan()

    expect(asPlan((await put(plan.id)).body)).toEqual(plan)
  })

  it('does not change the patient', async () => {
    const { id } = await createPlan()

    const response = await put(id, { patientId: 2 })

    expect(asPlan(response.body).patient.id).toBe(1)
  })

  it.each(['APPROVED', 'REJECTED'])('rejects a plan %s', async (status) => {
    const { id } = await createPlan()
    await putStatus(id, status)
    const answered = await get(id)

    const response = await put(id, {
      procedures: [{ procedureId: 1, quantity: 1 }],
    })

    expect(response.status).toBe(409)
    expect(await get(id)).toEqual(answered)
  })

  it('keeps what is not active anymore, but does not add it', async () => {
    const plan = await createPlan()
    await prisma.procedure.updateMany({ data: { isActive: false } })
    await prisma.practitioner.updateMany({ data: { isActive: false } })

    const same = await put(plan.id)
    const more = await put(plan.id, {
      procedures: [{ procedureId: 1, quantity: 3 }],
    })

    expect(same.status).toBe(200)
    expect(more.body).toEqual({
      errors: { procedures: 'Elegiste una prestación que no está activa' },
    })
    expect(await get(plan.id)).toEqual(plan)
  })

  it.each([
    ['practitionerId', { practitionerId: 99 }],
    ['procedures', { procedures: [] }],
    ['procedures', { procedures: [{ procedureId: 99, quantity: 1 }] }],
  ])('rejects a wrong %s', async (field, overrides) => {
    const plan = await createPlan()

    const response = await put(plan.id, overrides)

    expect(response.status).toBe(400)
    expect(Object.keys((response.body as { errors: object }).errors)).toEqual([
      field,
    ])
    expect(await get(plan.id)).toEqual(plan)
  })

  it.each(['99', 'abc'])('returns 404 for the plan %s', async (id) => {
    expect((await put(id)).status).toBe(404)
  })
})

describe('POST /api/treatment-plans/single-visits', () => {
  // 48.000 with 30 % covered.
  const visit = {
    patientId: 1,
    practitionerId: 1,
    procedureId: 1,
    method: 'CASH',
    amount: 33600,
  }
  const charge = (overrides: Record<string, unknown> = {}) =>
    request(app)
      .post(`${URL}/single-visits`)
      .send({ ...visit, ...overrides })

  it('creates a completed plan, done and paid today', async () => {
    const response = await charge()
    const plan = asPlan(response.body)

    expect(response.status).toBe(201)
    expect(plan).toMatchObject({
      status: 'COMPLETED',
      createdOn: today(),
      approvedOn: today(),
      completedOn: today(),
      payments: [{ amount: 33600, method: 'CASH', paidOn: today() }],
    })
    expect(summary(plan)).toEqual([['Obturación', 48000, 30, null]])
    expect(plan.items[0]?.performedOn).toBe(today())
    expect(planBalance(plan).due).toBe(0)
  })

  it('can be voided, with its payment', async () => {
    const { id } = asPlan((await charge()).body)
    const putVoid = () => request(app).put(`${URL}/${id}/void`)

    const response = await putVoid()
    const plan = asPlan(response.body)

    expect(response.status).toBe(200)
    expect(plan).toMatchObject({
      status: 'VOIDED',
      voidedOn: today(),
      payments: [{ amount: 33600, voidedOn: today() }],
    })
    expect(totalDebt([plan])).toBe(0)
    expect((await putVoid()).body).toEqual(plan)
    expect((await putStatus(id, 'PENDING')).status).toBe(409)
  })

  it('does not charge if the price is not what the screen said', async () => {
    await prisma.procedure.update({ where: { id: 1 }, data: { price: 50000 } })

    const response = await charge()

    expect(response.status).toBe(409)
    expect(await prisma.treatmentPlan.count()).toBe(0)
    expect(await prisma.payment.count()).toBe(0)
  })

  it('does not charge what is completely covered', async () => {
    await prisma.coverage.updateMany({
      where: { procedureId: 1 },
      data: { coveragePercentage: 100 },
    })

    expect((await charge({ amount: 0 })).status).toBe(400)
    expect(await prisma.treatmentPlan.count()).toBe(0)
  })

  it.each([
    ['patientId', { patientId: 99 }],
    ['practitionerId', { practitionerId: 99 }],
    ['procedureId', { procedureId: 99 }],
    ['procedureId', { procedureId: undefined }],
    ['method', { method: '' }],
  ])('rejects a wrong %s', async (field, overrides) => {
    const response = await charge(overrides)

    expect(response.status).toBe(400)
    expect(Object.keys((response.body as { errors: object }).errors)).toEqual([
      field,
    ])
    expect(await prisma.treatmentPlan.count()).toBe(0)
  })
})

describe('PUT /api/treatment-plans/:id/status', () => {
  it.each([
    ['APPROVED', { approvedOn: today(), rejectedOn: null }],
    ['REJECTED', { approvedOn: null, rejectedOn: today() }],
  ])('saves %s with its date, and can undo it', async (status, dates) => {
    const plan = await createPlan()

    const answered = await putStatus(plan.id, status)
    const undone = await putStatus(plan.id, 'PENDING')

    expect(asPlan(answered.body)).toEqual({ ...plan, status, ...dates })
    expect(asPlan(undone.body)).toEqual(plan)
  })

  it('does not go from one answer to the other', async () => {
    const { id } = await createPlan()
    await putStatus(id, 'APPROVED')

    const rejected = await putStatus(id, 'REJECTED')
    const repeated = await putStatus(id, 'APPROVED')

    expect(rejected.status).toBe(409)
    expect(repeated.status).toBe(200)
    expect((await get(id)).status).toBe('APPROVED')
  })

  it('does not change a completed plan', async () => {
    const { id } = await createPlan()
    await prisma.treatmentPlan.update({
      where: { id },
      data: { status: 'COMPLETED', completedOn: new Date('2026-12-24') },
    })

    expect((await putStatus(id, 'PENDING')).status).toBe(409)
  })

  it('does not accept completing it by hand', async () => {
    const { id } = await createPlan()

    expect((await putStatus(id, 'COMPLETED')).status).toBe(400)
  })

  it.each(['99', 'abc'])('returns 404 for the plan %s', async (id) => {
    expect((await putStatus(id, 'APPROVED')).status).toBe(404)
  })
})

it.each([
  [1, 409],
  [99, 404],
  ['abc', 404],
])('does not void the plan %s if it is not completed', async (id, status) => {
  await createPlan()

  const response = await request(app).put(`${URL}/${id}/void`)

  expect(response.status).toBe(status)
})

describe('GET /api/patients/:id/coverages', () => {
  const getCoverages = async (id: number | string) => {
    const response = await request(app).get(`/api/patients/${id}/coverages`)
    return { status: response.status, body: response.body as unknown }
  }

  it('returns what the plan of the patient covers', async () => {
    const { insurancePlan, coverages } = patientCoveragesSchema.parse(
      (await getCoverages(1)).body,
    )

    expect(insurancePlan).toEqual({
      id: 1,
      code: '310',
      insurer: { name: 'OSDE', hasAgreement: true },
    })
    expect(coverages.map(({ procedure }) => procedure.name)).toEqual([
      'Limpieza',
      'Obturación',
    ])
  })

  it('is empty without a plan or without an agreement', async () => {
    await prisma.insurer.update({
      where: { id: 1 },
      data: { hasAgreement: false },
    })

    expect((await getCoverages(2)).body).toEqual({
      insurancePlan: null,
      coverages: [],
    })
    expect((await getCoverages(1)).body).toEqual({
      insurancePlan: {
        id: 1,
        code: '310',
        insurer: { name: 'OSDE', hasAgreement: false },
      },
      coverages: [],
    })
  })

  it.each([99, 'abc'])('returns 404 for the patient %s', async (id) => {
    expect((await getCoverages(id)).status).toBe(404)
  })
})

describe('tables', () => {
  it.each(['APPROVED', 'REJECTED', 'COMPLETED', 'VOIDED'] as const)(
    'require the date of a plan that is %s',
    async (status) => {
      const { id } = await createPlan()

      await expect(
        prisma.treatmentPlan.update({ where: { id }, data: { status } }),
      ).rejects.toThrow('treatment_plans_status_date_check')
    },
  )

  it.each([
    ['price', { unitPrice: -1 }],
    ['single_value', { coveragePercentage: 30, coverageAmount: 5000 }],
    ['percentage', { coveragePercentage: 101 }],
    ['amount', { coverageAmount: 0 }],
    ['insurance_plan', { coverageAmount: 5000, insurancePlanId: null }],
    ['insurance_plan', {}],
  ])('check the %s of an item', async (name, wrong) => {
    const { id } = await createPlan()

    await expect(
      prisma.treatmentPlanItem.create({
        data: {
          treatmentPlanId: id,
          procedureId: 1,
          unitPrice: 1000,
          insurancePlanId: name === 'price' ? null : 1,
          ...wrong,
        },
      }),
    ).rejects.toThrow(`treatment_plan_items_${name}_check`)
  })
})
