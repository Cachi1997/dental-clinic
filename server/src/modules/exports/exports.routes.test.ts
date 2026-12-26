import { describe, expect, it, vi } from 'vitest'
import {
  auditPageSchema,
  clinicExportSchema,
  historyExportSchema,
  PATIENTS_PER_PAGE,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/exports/clinic'
const HISTORY_URL = '/api/exports/patients/1/history'

// The session is of practitioner 1.
const createPractitioner = async () => {
  await prisma.practitioner.create({
    data: {
      firstName: 'Laura',
      lastName: 'Galiano',
      documentType: 'DNI',
      documentNumber: '20111222',
    },
  })
  await prisma.user.update({
    where: { id: 1 },
    data: { role: 'PRACTITIONER', practitionerId: 1 },
  })
}

const getExport = async () =>
  clinicExportSchema.parse((await request(app).post(URL)).body)

const getLogs = async (query: Record<string, string | number>) =>
  auditPageSchema.parse(
    (await request(app).get('/api/audit-logs').query(query)).body,
  )

describe('POST /api/exports/clinic', () => {
  it('is only for practitioners', async () => {
    await prisma.user.update({
      where: { id: 1 },
      data: { role: 'RECEPTIONIST' },
    })

    expect((await request(app).post(URL)).status).toBe(403)
  })

  it('works when there is nothing yet', async () => {
    await createPractitioner()

    expect(await getExport()).toEqual({
      patients: [],
      appointments: [],
      treatmentPlans: [],
    })
  })

  it('is logged, each time', async () => {
    await createPractitioner()
    await getExport()
    await getExport()
    const { logs } = await getLogs({ action: 'EXPORT' })

    expect(logs).toHaveLength(2)
    expect(logs[0]).toMatchObject({
      user: { id: 1 },
      tableName: null,
      recordId: null,
      oldData: null,
      newData: null,
    })
  })

  it('gives nothing when it cannot be logged', async () => {
    await createPractitioner()
    vi.spyOn(prisma.auditLog, 'create').mockRejectedValueOnce(new Error('full'))
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    const response = await request(app).post(URL)

    expect(response.status).toBe(500)
    expect(response.body).not.toHaveProperty('patients')
  })

  it('returns everything, without pages', async () => {
    await createPractitioner()
    const total = PATIENTS_PER_PAGE + 1
    await prisma.patient.createMany({
      data: Array.from({ length: total }, (_, index) => ({
        firstName: 'Ana',
        lastName: 'Pérez',
        documentType: 'DNI' as const,
        documentNumber: String(30000000 + index),
        phone: '+5491112345678',
        searchText: 'ana perez',
      })),
    })
    await prisma.chair.create({ data: { number: 1 } })
    await prisma.procedure.create({
      data: { name: 'Consulta', price: 20000, durationMinutes: 30 },
    })
    await prisma.appointment.create({
      data: {
        patientId: 1,
        practitionerId: 1,
        chairId: 1,
        startsAt: '2020-03-02T13:00:00Z',
        endsAt: '2020-03-02T13:30:00Z',
        status: 'CANCELLED_BY_PATIENT',
      },
    })
    await prisma.treatmentPlan.create({
      data: {
        patientId: 1,
        practitionerId: 1,
        status: 'APPROVED',
        createdOn: new Date('2020-03-02'),
        approvedOn: new Date('2020-03-02'),
        items: { create: { procedureId: 1, unitPrice: 20000 } },
        payments: {
          create: {
            amount: 5000,
            method: 'CASH',
            paidOn: new Date('2020-03-02'),
            voidedOn: new Date('2020-03-03'),
          },
        },
      },
    })

    const { patients, appointments, treatmentPlans } = await getExport()

    expect(patients).toHaveLength(total)
    expect(appointments).toMatchObject([{ status: 'CANCELLED_BY_PATIENT' }])
    expect(treatmentPlans).toMatchObject([
      {
        items: [{ unitPrice: 20000 }],
        payments: [{ amount: 5000, voidedOn: '2020-03-03' }],
      },
    ])
  })
})

describe('POST /api/exports/patients/:patientId/history', () => {
  const createPatient = () =>
    prisma.patient.create({
      data: {
        firstName: 'Ana',
        lastName: 'Pérez',
        documentType: 'DNI',
        documentNumber: '30111222',
        phone: '+5491112345678',
        searchText: 'ana perez',
      },
    })

  it('returns the history and logs whose it is', async () => {
    await createPractitioner()
    await createPatient()
    await request(app)
      .post('/api/patients/1/clinical-notes')
      .send({ description: 'Control' })
    const response = await request(app).post(HISTORY_URL)
    const history = historyExportSchema.parse(response.body)
    const { logs, names } = await getLogs({ table: 'patients', recordId: 1 })

    expect(history).toMatchObject({
      patient: { id: 1 },
      notes: [{ description: 'Control' }],
      records: [],
    })
    expect(logs.map(({ action }) => action)).toEqual(['EXPORT', 'CREATE'])
    expect(logs[0]?.user?.id).toBe(1)
    expect(names.patient_id).toEqual({ 1: 'Pérez, Ana' })
  })

  it.each([1, 'abc'])('answers 404 for the patient %s', async (id) => {
    await createPractitioner()
    const response = await request(app).post(
      `/api/exports/patients/${id}/history`,
    )

    expect(response.status).toBe(404)
    expect((await getLogs({ action: 'EXPORT' })).logs).toEqual([])
  })

  it('is only for practitioners, and a rejected one is not logged', async () => {
    await createPatient()
    await prisma.user.update({
      where: { id: 1 },
      data: { role: 'RECEPTIONIST' },
    })

    expect((await request(app).post(HISTORY_URL)).status).toBe(403)
    expect(await prisma.auditLog.count({ where: { action: 'EXPORT' } })).toBe(0)
  })
})
