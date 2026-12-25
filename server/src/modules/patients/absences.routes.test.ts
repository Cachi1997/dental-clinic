import { describe, expect, it } from 'vitest'
import {
  patientAbsencesSchema,
  type AppointmentStatus,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const FROM = '2026-01-01'

const setUp = async () => {
  const practitioner = await prisma.practitioner.create({
    data: {
      firstName: 'Laura',
      lastName: 'Galiano',
      documentType: 'DNI',
      documentNumber: '20111222',
    },
  })
  const chair = await prisma.chair.create({ data: { number: 1 } })

  // Each day has one appointment at most: the chair is always the same.
  return async (
    lastName: string,
    appointments: [startsAt: string, status: AppointmentStatus][],
  ) => {
    const patient = await prisma.patient.create({
      data: {
        firstName: 'Ana',
        lastName,
        documentType: 'DNI',
        documentNumber: lastName,
        phone: '+5491112345678',
        searchText: lastName,
      },
    })
    await prisma.appointment.createMany({
      data: appointments.map(([start, status]) => {
        const startsAt = new Date(start)
        return {
          patientId: patient.id,
          practitionerId: practitioner.id,
          chairId: chair.id,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 30 * 60_000),
          status,
        }
      }),
    })
    return patient
  }
}

const list = async (from = FROM) => {
  const response = await request(app)
    .get('/api/patients/absences')
    .query({ from })
  expect(response.status).toBe(200)
  return patientAbsencesSchema.array().parse(response.body)
}

describe('GET /api/patients/absences', () => {
  it('returns how many appointments the patient missed and attended', async () => {
    const createPatient = await setUp()
    const { id } = await createPatient('Pérez', [
      ['2026-03-02T10:00:00-03:00', 'NO_SHOW'],
      ['2026-05-04T10:00:00-03:00', 'NO_SHOW'],
      ['2026-04-06T10:00:00-03:00', 'ATTENDED'],
    ])

    expect(await list()).toEqual([
      {
        patient: {
          id,
          firstName: 'Ana',
          lastName: 'Pérez',
          phone: '+5491112345678',
        },
        missed: 2,
        attended: 1,
        lastMissedAt: '2026-05-04T13:00:00.000Z',
      },
    ])
  })

  it('leaves out a patient who missed once', async () => {
    const createPatient = await setUp()
    await createPatient('Pérez', [['2026-03-02T10:00:00-03:00', 'NO_SHOW']])

    expect(await list()).toEqual([])
  })

  it('does not count the cancelled or scheduled appointments', async () => {
    const createPatient = await setUp()
    await createPatient('Pérez', [
      ['2026-03-02T10:00:00-03:00', 'NO_SHOW'],
      ['2026-03-03T10:00:00-03:00', 'CANCELLED_BY_PATIENT'],
      ['2026-03-04T10:00:00-03:00', 'CANCELLED_BY_OFFICE'],
      ['2026-03-05T10:00:00-03:00', 'SCHEDULED'],
    ])

    expect(await list()).toEqual([])
  })

  it('counts from the start of the day at the clinic', async () => {
    const createPatient = await setUp()
    await createPatient('Pérez', [
      ['2026-02-28T23:30:00-03:00', 'NO_SHOW'],
      ['2026-03-01T00:00:00-03:00', 'NO_SHOW'],
      ['2026-03-02T10:00:00-03:00', 'NO_SHOW'],
    ])

    expect((await list('2026-02-28'))[0]?.missed).toBe(3)
    expect((await list('2026-03-01'))[0]?.missed).toBe(2)
    expect(await list('2026-03-02')).toEqual([])
  })

  it('orders by the number of absences, and then by name', async () => {
    const createPatient = await setUp()
    await createPatient('Pérez', [
      ['2026-03-02T10:00:00-03:00', 'NO_SHOW'],
      ['2026-03-03T10:00:00-03:00', 'NO_SHOW'],
    ])
    await createPatient('Acosta', [
      ['2026-04-02T10:00:00-03:00', 'NO_SHOW'],
      ['2026-04-03T10:00:00-03:00', 'NO_SHOW'],
    ])
    await createPatient('Zárate', [
      ['2026-05-02T10:00:00-03:00', 'NO_SHOW'],
      ['2026-05-03T10:00:00-03:00', 'NO_SHOW'],
      ['2026-05-04T10:00:00-03:00', 'NO_SHOW'],
    ])

    expect((await list()).map(({ patient }) => patient.lastName)).toEqual([
      'Zárate',
      'Acosta',
      'Pérez',
    ])
  })

  it.each([{}, { from: 'ayer' }])('rejects the query %j', async (query) => {
    const response = await request(app)
      .get('/api/patients/absences')
      .query(query)

    expect(response.status).toBe(400)
  })
})
