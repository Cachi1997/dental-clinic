import { describe, expect, it } from 'vitest'
import { clinicExportSchema, PATIENTS_PER_PAGE } from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/exports'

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
  clinicExportSchema.parse((await request(app).get(URL)).body)

describe('GET /api/exports', () => {
  it('is only for practitioners', async () => {
    await prisma.user.update({
      where: { id: 1 },
      data: { role: 'RECEPTIONIST' },
    })

    expect((await request(app).get(URL)).status).toBe(403)
  })

  it('works when there is nothing yet', async () => {
    await createPractitioner()

    expect(await getExport()).toEqual({
      patients: [],
      appointments: [],
      treatmentPlans: [],
    })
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
