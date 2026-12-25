import { beforeEach, describe, expect, it } from 'vitest'
import {
  monthlyReportSchema,
  patientDebtSchema,
  type AppointmentStatus,
  type PaymentMethod,
  type TreatmentPlanStatus,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

// The session is of practitioner 1. Procedure 1 costs $ 48.000 and procedure 2
// costs $ 20.000.
beforeEach(async () => {
  const person = { lastName: 'Pérez', documentType: 'DNI' as const }
  await prisma.patient.createMany({
    data: ['Ana', 'Raúl'].map((firstName) => ({
      ...person,
      firstName,
      documentNumber: firstName,
      phone: '+5491112345678',
      searchText: firstName,
    })),
  })
  await prisma.practitioner.create({
    data: { ...person, firstName: 'Laura', documentNumber: '1' },
  })
  await prisma.user.update({
    where: { id: 1 },
    data: { role: 'PRACTITIONER', practitionerId: 1 },
  })
  await prisma.insurer.create({
    data: { name: 'OSDE', insurancePlans: { create: { code: '310' } } },
  })
  await prisma.chair.create({ data: { number: 1 } })
  await prisma.procedure.createMany({
    data: [
      { name: 'Obturación', price: 48000, durationMinutes: 30 },
      { name: 'Consulta', price: 20000, durationMinutes: 30 },
    ],
  })
})

type Item = { procedureId?: number; performedOn?: string; percentage?: number }
type Paid = {
  amount: number
  paidOn: string
  method?: PaymentMethod
  isVoided?: boolean
}

const day = (date: string) => new Date(date)

const createPlan = ({
  patientId = 1,
  status = 'APPROVED',
  items,
  payments = [],
}: {
  patientId?: number
  status?: TreatmentPlanStatus
  items: Item[]
  payments?: Paid[]
}) => {
  const createdOn = day('2026-01-01')
  return prisma.treatmentPlan.create({
    data: {
      patientId,
      practitionerId: 1,
      status,
      createdOn,
      approvedOn: status === 'PENDING' ? null : createdOn,
      completedOn:
        status === 'COMPLETED' || status === 'VOIDED' ? createdOn : null,
      voidedOn: status === 'VOIDED' ? createdOn : null,
      items: {
        create: items.map(({ procedureId = 1, performedOn, percentage }) => ({
          procedureId,
          unitPrice: procedureId === 1 ? 48000 : 20000,
          coveragePercentage: percentage,
          insurancePlanId: percentage === undefined ? null : 1,
          performedOn: performedOn && day(performedOn),
        })),
      },
      payments: {
        create: payments.map(({ amount, paidOn, method, isVoided }) => ({
          amount,
          method: method ?? 'CASH',
          paidOn: day(paidOn),
          voidedOn: isVoided ? day(paidOn) : null,
        })),
      },
    },
  })
}

const getMonth = async (month = '2026-02') => {
  const response = await request(app)
    .get('/api/reports/monthly')
    .query({ month })
  expect(response.status).toBe(200)
  return monthlyReportSchema.parse(response.body)
}

describe('GET /api/reports/monthly', () => {
  it('has apart what the insurers paid in the month', async () => {
    await createPlan({
      items: [
        { performedOn: '2026-01-05', percentage: 50 },
        { performedOn: '2026-01-05', percentage: 50 },
      ],
    })
    const pay = (paidOn: string, amounts: number[], isVoided = false) =>
      prisma.insurerPayment.create({
        data: {
          insurerId: 1,
          paidOn: day(paidOn),
          voidedOn: isVoided ? day(paidOn) : null,
          items: {
            create: amounts.map((amount, index) => ({
              treatmentPlanItemId: index + 1,
              amount,
              isFinal: false,
            })),
          },
        },
      })
    await pay('2026-02-01', [0.1, 0.2])
    await pay('2026-02-28', [100])
    await pay('2026-02-10', [0, 0])
    await pay('2026-02-10', [500], true)
    await pay('2026-03-01', [1000])
    const report = await getMonth()

    expect(report.collectedFromInsurers).toEqual({ count: 2, total: 100.3 })
    expect(report.collected.total).toBe(0)
  })

  it('is all zeros in a month without activity', async () => {
    expect(await getMonth()).toEqual({
      performed: { count: 0, price: 0, covered: 0, patient: 0 },
      collected: { total: 0, byMethod: [] },
      collectedFromInsurers: { count: 0, total: 0 },
      appointments: {
        SCHEDULED: 0,
        ATTENDED: 0,
        CANCELLED_BY_PATIENT: 0,
        CANCELLED_BY_OFFICE: 0,
        NO_SHOW: 0,
      },
      procedures: [],
    })
  })

  it('has what was done from the first day of the month to the last', async () => {
    await createPlan({
      items: [
        { performedOn: '2026-01-31' },
        { performedOn: '2026-02-01', percentage: 25 },
        { performedOn: '2026-02-28', procedureId: 2 },
        { performedOn: '2026-03-01' },
        {},
      ],
    })

    const { performed, procedures } = await getMonth()

    expect(performed).toEqual({
      count: 2,
      price: 68000,
      covered: 12000,
      patient: 56000,
    })
    expect(procedures).toEqual([
      { id: 1, name: 'Obturación', count: 1, price: 48000 },
      { id: 2, name: 'Consulta', count: 1, price: 20000 },
    ])
  })

  it('puts first the procedure that was done the most', async () => {
    const performedOn = '2026-02-10'
    await createPlan({
      items: [
        { performedOn },
        { performedOn, procedureId: 2 },
        { performedOn, procedureId: 2 },
      ],
    })

    const { procedures } = await getMonth()

    expect(procedures.map(({ id, count }) => [id, count])).toEqual([
      [2, 2],
      [1, 1],
    ])
  })

  it('adds the payments of the month by method', async () => {
    await createPlan({
      items: [{}, {}],
      payments: [
        { amount: 1000.1, paidOn: '2026-02-01' },
        { amount: 2000.2, paidOn: '2026-02-28' },
        { amount: 5000, paidOn: '2026-02-15', method: 'TRANSFER' },
        { amount: 7000, paidOn: '2026-02-15', isVoided: true },
        { amount: 9000, paidOn: '2026-03-01' },
      ],
    })

    expect((await getMonth()).collected).toEqual({
      total: 8000.3,
      byMethod: [
        { method: 'TRANSFER', count: 1, total: 5000 },
        { method: 'CASH', count: 2, total: 3000.3 },
      ],
    })
  })

  it('leaves out a voided visit', async () => {
    await createPlan({
      status: 'VOIDED',
      items: [{ performedOn: '2026-02-10' }],
      payments: [{ amount: 48000, paidOn: '2026-02-10', isVoided: true }],
    })

    const { performed, collected, procedures } = await getMonth()

    expect(performed.count).toBe(0)
    expect(collected.total).toBe(0)
    expect(procedures).toEqual([])
  })

  it('counts the appointments with the days of the clinic', async () => {
    const appointments: [string, AppointmentStatus][] = [
      ['2026-01-31T23:30:00-03:00', 'NO_SHOW'],
      ['2026-02-01T00:00:00-03:00', 'NO_SHOW'],
      ['2026-02-10T10:00:00-03:00', 'ATTENDED'],
      ['2026-02-28T23:30:00-03:00', 'ATTENDED'],
      ['2026-03-01T00:00:00-03:00', 'ATTENDED'],
    ]
    await prisma.appointment.createMany({
      data: appointments.map(([start, status]) => ({
        patientId: 1,
        practitionerId: 1,
        chairId: 1,
        startsAt: day(start),
        endsAt: new Date(Date.parse(start) + 30 * 60_000),
        status,
      })),
    })

    expect((await getMonth()).appointments).toMatchObject({
      NO_SHOW: 1,
      ATTENDED: 2,
      SCHEDULED: 0,
    })
  })

  it.each([undefined, '2026', '2026-13', '2026-2', '0000-01'])(
    'rejects the month %s',
    async (month) => {
      const response = await request(app)
        .get('/api/reports/monthly')
        .query({ month })

      expect(response.status).toBe(400)
    },
  )
})

describe('GET /api/reports/debts', () => {
  const getDebts = async () => {
    const response = await request(app).get('/api/reports/debts')
    expect(response.status).toBe(200)
    return patientDebtSchema.array().parse(response.body)
  }

  it('adds the plans of each patient, from the one who owes the most', async () => {
    const done = { performedOn: '2026-02-10' }
    await createPlan({ items: [{ ...done, percentage: 50 }] })
    await createPlan({
      status: 'COMPLETED',
      items: [{ ...done, procedureId: 2 }],
      payments: [
        { amount: 5000.5, paidOn: '2026-02-10' },
        { amount: 1000, paidOn: '2026-02-10', isVoided: true },
      ],
    })
    await createPlan({
      patientId: 2,
      items: [done, {}],
      payments: [{ amount: 10000, paidOn: '2026-02-10' }],
    })

    const debts = await getDebts()

    expect(debts).toEqual([
      {
        patient: {
          id: 2,
          firstName: 'Raúl',
          lastName: 'Pérez',
          phone: '+5491112345678',
        },
        total: 86000,
        performed: 38000,
      },
      expect.objectContaining({ total: 38999.5, performed: 38999.5 }),
    ])
  })

  it('has nothing for the work that is not done yet', async () => {
    await createPlan({
      items: [{ performedOn: '2026-02-10', procedureId: 2 }, {}],
      payments: [{ amount: 30000, paidOn: '2026-02-10' }],
    })

    expect(await getDebts()).toMatchObject([{ total: 38000, performed: 0 }])
  })

  it('leaves out who paid everything, and the plans without debt', async () => {
    await createPlan({
      items: [{ procedureId: 2 }],
      payments: [{ amount: 20000, paidOn: '2026-02-10' }],
    })
    await createPlan({ status: 'PENDING', items: [{}] })
    await createPlan({ status: 'VOIDED', items: [{}] })

    expect(await getDebts()).toEqual([])
  })
})

it('is not for receptionists', async () => {
  await prisma.user.update({
    where: { id: 1 },
    data: { role: 'RECEPTIONIST', practitionerId: null },
  })

  const responses = await Promise.all([
    request(app).get('/api/reports/monthly').query({ month: '2026-02' }),
    request(app).get('/api/reports/debts'),
  ])

  expect(responses.map(({ status }) => status)).toEqual([403, 403])
})
