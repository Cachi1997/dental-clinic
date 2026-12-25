import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  overduePageSchema,
  type AppointmentStatus,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/patients/overdue'

// Only the date: the database connection needs the real timers.
beforeEach(async () => {
  vi.useFakeTimers({
    now: new Date('2026-08-31T12:00:00-03:00'),
    toFake: ['Date'],
  })
  await prisma.session.updateMany({
    data: { expiresAt: new Date('2099-01-01') },
  })
  await prisma.practitioner.create({
    data: {
      firstName: 'Laura',
      lastName: 'Galiano',
      documentType: 'DNI',
      documentNumber: '20111222',
    },
  })
  await prisma.chair.create({ data: { number: 1 } })
  await prisma.procedure.create({
    data: { name: 'Limpieza', price: 1000, durationMinutes: 30 },
  })
})

afterEach(() => {
  vi.useRealTimers()
})

const createPatient = (lastName: string) =>
  prisma.patient.create({
    data: {
      firstName: 'Ana',
      lastName,
      documentType: 'DNI',
      documentNumber: lastName,
      phone: '+5491112345678',
      searchText: lastName,
    },
  })

const addAppointment = (
  patientId: number,
  start: string,
  status: AppointmentStatus = 'ATTENDED',
) => {
  const startsAt = new Date(start)
  return prisma.appointment.create({
    data: {
      patientId,
      practitionerId: 1,
      chairId: 1,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 15 * 60_000),
      status,
    },
  })
}

const addNote = (patientId: number, recordedAt: string, correctsId?: number) =>
  prisma.clinicalNote.create({
    data: {
      patientId,
      practitionerId: 1,
      description: 'Control',
      recordedAt: new Date(recordedAt),
      correctsId,
      correctionReason: correctsId ? 'Faltaba algo' : null,
    },
  })

const list = async (query: Record<string, number> = {}) => {
  const response = await request(app)
    .get(URL)
    .query({ months: 6, ...query })
  expect(response.status).toBe(200)
  return overduePageSchema.parse(response.body)
}

const names = async (query?: Record<string, number>) =>
  (await list(query)).patients.map(({ patient }) => patient.lastName)

describe('GET /api/patients/overdue', () => {
  it('returns who to call and when they came last', async () => {
    const { id } = await createPatient('Pérez')
    await addAppointment(id, '2025-05-05T10:00:00-03:00')
    // Still the 5th in Argentina.
    await addAppointment(id, '2026-01-05T23:00:00-03:00')

    expect(await list()).toEqual({
      patients: [
        {
          patient: {
            id,
            firstName: 'Ana',
            lastName: 'Pérez',
            phone: '+5491112345678',
            guardian: null,
          },
          lastVisitOn: '2026-01-05',
        },
      ],
      total: 1,
    })
  })

  // Six months before August 31 is the last day of February.
  it.each([
    ['2026-02-27', ['Pérez']],
    ['2026-02-28', []],
  ])('with a last visit on %s returns %j', async (day, expected) => {
    const { id } = await createPatient('Pérez')
    await addAppointment(id, `${day}T10:00:00-03:00`)

    expect(await names()).toEqual(expected)
  })

  it('uses the number of months', async () => {
    const { id } = await createPatient('Pérez')
    await addAppointment(id, '2025-10-01T10:00:00-03:00')

    expect(await names({ months: 6 })).toEqual(['Pérez'])
    expect(await names({ months: 12 })).toEqual([])
  })

  it('leaves out who never came', async () => {
    const { id } = await createPatient('Pérez')
    await addAppointment(id, '2025-10-01T10:00:00-03:00', 'NO_SHOW')
    await addAppointment(
      id,
      '2025-10-02T10:00:00-03:00',
      'CANCELLED_BY_PATIENT',
    )

    expect(await names()).toEqual([])
  })

  it.each<[AppointmentStatus, string, string[]]>([
    // Later today, tomorrow, and one that nobody marked.
    ['SCHEDULED', '2026-08-31T17:00:00-03:00', []],
    ['SCHEDULED', '2026-09-01T10:00:00-03:00', []],
    ['SCHEDULED', '2026-08-30T10:00:00-03:00', ['Pérez']],
    ['CANCELLED_BY_PATIENT', '2026-09-01T10:00:00-03:00', ['Pérez']],
  ])(
    'with an appointment %s on %s returns %j',
    async (status, day, expected) => {
      const { id } = await createPatient('Pérez')
      await addAppointment(id, '2025-10-01T10:00:00-03:00')
      await addAppointment(id, day, status)

      expect(await names()).toEqual(expected)
    },
  )

  it('knows the visits without an appointment', async () => {
    const [noted, treated, voided] = await Promise.all(
      ['Noted', 'Treated', 'Voided'].map(createPatient),
    )
    for (const [index, { id }] of [noted, treated, voided].entries()) {
      await addAppointment(id, `2025-10-0${index + 1}T10:00:00-03:00`)
    }
    await addNote(noted.id, '2026-08-01T10:00:00-03:00')
    const addPlan = (patientId: number, status: 'APPROVED' | 'VOIDED') =>
      prisma.treatmentPlan.create({
        data: {
          patientId,
          practitionerId: 1,
          status,
          createdOn: new Date('2026-08-01'),
          approvedOn: status === 'APPROVED' ? new Date('2026-08-01') : null,
          voidedOn: status === 'VOIDED' ? new Date('2026-08-02') : null,
          items: {
            create: {
              procedureId: 1,
              unitPrice: 1000,
              performedOn: new Date('2026-08-01'),
            },
          },
        },
      })
    await addPlan(treated.id, 'APPROVED')
    await addPlan(voided.id, 'VOIDED')

    expect(await names()).toEqual(['Voided'])
  })

  it('does not take a correction as a visit', async () => {
    const { id } = await createPatient('Pérez')
    const note = await addNote(id, '2025-10-01T10:00:00-03:00')
    await addNote(id, '2026-08-01T10:00:00-03:00', note.id)

    expect((await list()).patients[0]?.lastVisitOn).toBe('2025-10-01')
  })

  it('goes from the last visit to the oldest one, in pages', async () => {
    for (let index = 0; index < 21; index++) {
      const { id } = await createPatient(`P${index}`)
      const day = String(index + 1).padStart(2, '0')
      await addAppointment(id, `2025-10-${day}T10:00:00-03:00`)
    }
    const first = await list()

    expect(first.total).toBe(21)
    expect(first.patients).toHaveLength(20)
    expect(first.patients[0]?.patient.lastName).toBe('P20')
    expect(await names({ page: 2 })).toEqual(['P0'])
    expect(await list({ page: 3 })).toEqual({ patients: [], total: 21 })
  })

  it.each([{}, { months: 0 }, { months: 'x' }, { months: 6, page: 0 }])(
    'rejects the query %j',
    async (query) => {
      expect((await request(app).get(URL).query(query)).status).toBe(400)
    },
  )
})
