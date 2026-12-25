import { beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  appointmentSchema,
  type AppointmentStatus,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/appointments'

const asAppointment = (body: unknown) => appointmentSchema.parse(body)
const asAppointments = (body: unknown) => appointmentSchema.array().parse(body)
const asErrors = (body: unknown) =>
  z.object({ errors: z.record(z.string(), z.string()) }).parse(body).errors
const asMessage = (body: unknown) =>
  z.object({ message: z.string() }).parse(body).message

const CHAIR_BUSY = 'El sillón ya tiene un turno en ese horario'
const PRACTITIONER_BUSY = 'El profesional ya tiene un turno en ese horario'

// A time on the same day, in Argentina.
const at = (time: string) => `2027-03-10T${time}:00-03:00`

const createPractitioner = (documentNumber: string, isActive = true) =>
  prisma.practitioner.create({
    data: {
      firstName: 'Gabriel',
      lastName: 'Suárez',
      documentType: 'DNI',
      documentNumber,
      isActive,
    },
  })

// Every test starts with a patient, two practitioners and two chairs. Their ids
// restart with each test, so they are always 1 and 2.
beforeEach(async () => {
  await prisma.patient.create({
    data: {
      firstName: 'Ana',
      lastName: 'Pérez',
      documentType: 'DNI',
      documentNumber: '30123456',
      phone: '+5491112345678',
      searchText: 'ana perez',
    },
  })
  await createPractitioner('1')
  await createPractitioner('2')
  await prisma.chair.create({ data: { number: 1 } })
  await prisma.chair.create({ data: { number: 2 } })
})

const draft = {
  patientId: 1,
  practitionerId: 1,
  chairId: 1,
  startsAt: at('10:00'),
  endsAt: at('10:30'),
}

const post = (overrides: Record<string, unknown> = {}) =>
  request(app)
    .post(URL)
    .send({ ...draft, procedures: [], ...overrides })

const put = (id: number, overrides: Record<string, unknown> = {}) =>
  request(app)
    .put(`${URL}/${id}`)
    .send({ ...draft, procedures: [], ...overrides })

const putStatus = (id: number, status: string) =>
  request(app).put(`${URL}/${id}/status`).send({ status })

const createAppointment = async (overrides: Record<string, unknown> = {}) =>
  asAppointment((await post(overrides)).body)

const list = (from: string, to: string) =>
  request(app).get(URL).query({ from, to })

describe('GET /api/appointments', () => {
  it('returns the appointments ordered by time and chair', async () => {
    const late = await createAppointment({
      startsAt: at('15:00'),
      endsAt: at('16:00'),
    })
    const secondChair = await createAppointment({
      practitionerId: 2,
      chairId: 2,
    })
    const firstChair = await createAppointment()

    const response = await list('2027-03-10', '2027-03-10')

    expect(response.status).toBe(200)
    expect(asAppointments(response.body)).toEqual([
      firstChair,
      secondChair,
      late,
    ])
  })

  it('includes both days, from midnight to midnight in Argentina', async () => {
    const times = [
      ['2027-03-09T23:30:00-03:00', '2027-03-09T23:45:00-03:00'],
      ['2027-03-10T00:00:00-03:00', '2027-03-10T00:30:00-03:00'],
      ['2027-03-11T23:30:00-03:00', '2027-03-11T23:45:00-03:00'],
      ['2027-03-12T00:00:00-03:00', '2027-03-12T00:30:00-03:00'],
    ]
    for (const [startsAt, endsAt] of times) {
      await createAppointment({ startsAt, endsAt })
    }

    const response = await list('2027-03-10', '2027-03-11')

    expect(asAppointments(response.body).map(({ id }) => id)).toEqual([2, 3])
  })

  it('has no end without the final day', async () => {
    const times = [
      ['2027-03-09T10:00:00-03:00', '2027-03-09T10:30:00-03:00'],
      ['2027-03-10T10:00:00-03:00', '2027-03-10T10:30:00-03:00'],
      ['2028-03-10T10:00:00-03:00', '2028-03-10T10:30:00-03:00'],
    ]
    for (const [startsAt, endsAt] of times) {
      await createAppointment({ startsAt, endsAt })
    }

    const response = await request(app).get(URL).query({ from: '2027-03-10' })

    expect(asAppointments(response.body).map(({ id }) => id)).toEqual([2, 3])
  })

  it('requires the first day', async () => {
    const response = await request(app).get(URL)

    expect(response.status).toBe(400)
    expect(Object.keys(asErrors(response.body))).toEqual(['from'])
  })

  it('rejects a range that ends before it starts', async () => {
    const response = await list('2027-03-11', '2027-03-10')

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      to: 'La fecha final no puede ser anterior a la inicial',
    })
  })
})

describe('GET /api/appointments/:id', () => {
  it('returns the appointment', async () => {
    const created = await createAppointment()

    const response = await request(app).get(`${URL}/${created.id}`)

    expect(response.status).toBe(200)
    expect(asAppointment(response.body)).toEqual(created)
  })

  it.each(['999', 'abc'])('returns 404 when the id is "%s"', async (id) => {
    const response = await request(app).get(`${URL}/${id}`)

    expect(response.status).toBe(404)
    expect(asMessage(response.body)).toBe('Turno no encontrado')
  })
})

describe('POST /api/appointments', () => {
  it('creates a scheduled appointment, with its details', async () => {
    const response = await post()

    expect(response.status).toBe(201)
    expect(asAppointment(response.body)).toEqual({
      id: 1,
      startsAt: '2027-03-10T13:00:00.000Z',
      endsAt: '2027-03-10T13:30:00.000Z',
      status: 'SCHEDULED',
      patient: {
        id: 1,
        firstName: 'Ana',
        lastName: 'Pérez',
        phone: '+5491112345678',
      },
      practitioner: { id: 1, firstName: 'Gabriel', lastName: 'Suárez' },
      chair: { id: 1, number: 1 },
      procedures: [],
    })
  })

  it('ignores a status sent in the body', async () => {
    const response = await post({ status: 'ATTENDED' })

    expect(asAppointment(response.body).status).toBe('SCHEDULED')
  })

  it('reports the missing fields in Spanish', async () => {
    const response = await request(app).post(URL).send({})

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      patientId: 'Elegí un paciente',
      practitionerId: 'Elegí un profesional',
      chairId: 'Elegí un sillón',
      startsAt: 'Indicá cuándo empieza el turno',
      endsAt: 'Indicá cuándo termina el turno',
      procedures: 'Indicá las prestaciones',
    })
  })

  it('rejects a time without its time zone', async () => {
    const response = await post({ startsAt: '2027-03-10T10:00:00' })

    expect(response.status).toBe(400)
    expect(Object.keys(asErrors(response.body))).toEqual(['startsAt'])
  })

  it.each(['10:00', '09:30'])(
    'rejects an appointment from 10:00 to %s',
    async (time) => {
      const response = await post({ endsAt: at(time) })

      expect(response.status).toBe(400)
      expect(asErrors(response.body)).toEqual({
        endsAt: 'El turno tiene que terminar después de empezar',
      })
    },
  )

  it('compares the times as moments, whatever their time zone', async () => {
    // 12:00 in UTC is 09:00 in Argentina, before the start.
    const response = await post({ endsAt: '2027-03-10T12:00:00Z' })

    expect(response.status).toBe(400)
  })

  it.each([
    ['patientId', 'El paciente elegido no existe'],
    ['practitionerId', 'El profesional elegido no existe'],
    ['chairId', 'El sillón elegido no existe'],
  ])('rejects a %s that does not exist', async (field, message) => {
    const response = await post({ [field]: 999 })

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({ [field]: message })
  })

  it('rejects an inactive practitioner', async () => {
    const { id } = await createPractitioner('3', false)

    const response = await post({ practitionerId: id })

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      practitionerId: 'El profesional elegido no está activo',
    })
  })
})

describe('overlapping appointments', () => {
  beforeEach(async () => {
    await createAppointment({ startsAt: at('10:00'), endsAt: at('11:00') })
  })

  it.each([
    ['the same time', '10:00', '11:00'],
    ['over the start', '09:30', '10:15'],
    ['over the end', '10:45', '11:30'],
    ['inside', '10:15', '10:30'],
    ['around it', '09:00', '12:00'],
  ])('are rejected in the same chair: %s', async (_case, start, end) => {
    const response = await post({
      practitionerId: 2,
      startsAt: at(start),
      endsAt: at(end),
    })

    expect(response.status).toBe(409)
    expect(asMessage(response.body)).toBe(CHAIR_BUSY)
  })

  it('are rejected for the same practitioner in another chair', async () => {
    const response = await post({ chairId: 2 })

    expect(response.status).toBe(409)
    expect(asMessage(response.body)).toBe(PRACTITIONER_BUSY)
  })

  it('are accepted for another practitioner in another chair', async () => {
    const response = await post({ practitionerId: 2, chairId: 2 })

    expect(response.status).toBe(201)
  })

  it.each([
    ['ends when the other starts', '09:30', '10:00'],
    ['starts when the other ends', '11:00', '11:30'],
  ])('do not include one that %s', async (_case, start, end) => {
    const response = await post({ startsAt: at(start), endsAt: at(end) })

    expect(response.status).toBe(201)
  })

  it.each<[AppointmentStatus, number]>([
    ['CANCELLED_BY_PATIENT', 201],
    ['CANCELLED_BY_OFFICE', 201],
    ['ATTENDED', 409],
    ['NO_SHOW', 409],
  ])('when the other is %s answer %i', async (status, expected) => {
    await putStatus(1, status)

    const response = await post()

    expect(response.status).toBe(expected)
  })

  it('are rejected when both requests arrive at the same time', async () => {
    const time = { startsAt: at('16:00'), endsAt: at('17:00') }

    const responses = await Promise.all([post(time), post(time)])

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409])
  })
})

describe('PUT /api/appointments/:id', () => {
  it('moves the appointment to another time and chair', async () => {
    const created = await createAppointment()

    const response = await put(created.id, {
      chairId: 2,
      startsAt: at('10:15'),
      endsAt: at('11:00'),
    })
    const stored = await request(app).get(`${URL}/${created.id}`)

    expect(response.status).toBe(200)
    expect(asAppointment(response.body)).toEqual({
      ...created,
      chair: { id: 2, number: 2 },
      startsAt: '2027-03-10T13:15:00.000Z',
      endsAt: '2027-03-10T14:00:00.000Z',
    })
    expect(asAppointment(stored.body)).toEqual(asAppointment(response.body))
  })

  it('rejects a time that is taken and keeps the original', async () => {
    await createAppointment()
    const created = await createAppointment({
      startsAt: at('12:00'),
      endsAt: at('12:30'),
    })

    const response = await put(created.id)
    const stored = await request(app).get(`${URL}/${created.id}`)

    expect(response.status).toBe(409)
    expect(asAppointment(stored.body)).toEqual(created)
  })

  it('keeps its practitioner after they are deactivated', async () => {
    const created = await createAppointment()
    await prisma.practitioner.update({
      where: { id: 1 },
      data: { isActive: false },
    })

    const response = await put(created.id, { chairId: 2 })

    expect(response.status).toBe(200)
  })

  it('returns 404 when the appointment does not exist', async () => {
    const response = await put(999)

    expect(response.status).toBe(404)
  })
})

describe('PUT /api/appointments/:id/status', () => {
  it('changes only the status', async () => {
    const created = await createAppointment()

    const response = await putStatus(created.id, 'NO_SHOW')

    expect(response.status).toBe(200)
    expect(asAppointment(response.body)).toEqual({
      ...created,
      status: 'NO_SHOW',
    })
  })

  it('cannot schedule again when the time was given to someone else', async () => {
    const created = await createAppointment()
    await putStatus(created.id, 'CANCELLED_BY_PATIENT')
    await createAppointment()

    const response = await putStatus(created.id, 'SCHEDULED')

    expect(response.status).toBe(409)
  })

  it('rejects an unknown status', async () => {
    const created = await createAppointment()

    const response = await putStatus(created.id, 'LATE')

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      status: 'Elegí un estado válido',
    })
  })

  it('returns 404 when the appointment does not exist', async () => {
    const response = await putStatus(999, 'ATTENDED')

    expect(response.status).toBe(404)
  })
})

describe('DELETE /api/appointments/:id', () => {
  it('does not exist, because appointments are cancelled instead', async () => {
    const created = await createAppointment()

    const response = await request(app).delete(`${URL}/${created.id}`)

    expect(response.status).toBe(404)
  })
})

describe('appointments table', () => {
  it('rejects an appointment that ends before it starts', async () => {
    await expect(
      prisma.appointment.create({
        data: { ...draft, startsAt: at('11:00'), endsAt: at('10:00') },
      }),
    ).rejects.toThrow('appointments_ends_after_start_check')
  })
})

describe('blocked times', () => {
  const CLINIC_BLOCKED = 'El consultorio tiene bloqueado ese horario'
  const PRACTITIONER_BLOCKED = 'El profesional tiene bloqueado ese horario'

  // From 10:00 to 12:00.
  const block = (practitionerId: number | null = null) =>
    prisma.scheduleBlock.create({
      data: { practitionerId, startsAt: at('10:00'), endsAt: at('12:00') },
    })

  it.each([
    [null, CLINIC_BLOCKED],
    [1, PRACTITIONER_BLOCKED],
  ])('reject a new appointment, for practitioner %s', async (id, message) => {
    await block(id)

    const response = await post()

    expect(response.status).toBe(409)
    expect(asMessage(response.body)).toBe(message)
  })

  it('accept the time right before and after', async () => {
    await block()

    const before = await post({ startsAt: at('09:30'), endsAt: at('10:00') })
    const after = await post({ startsAt: at('12:00'), endsAt: at('12:30') })

    expect([before.status, after.status]).toEqual([201, 201])
  })

  it('accept another practitioner', async () => {
    await block(2)

    expect((await post()).status).toBe(201)
  })

  it('keep the appointments they already had, and let them be corrected', async () => {
    const { id } = await createAppointment()
    await block()

    expect((await put(id, { chairId: 2 })).status).toBe(200)
    expect((await putStatus(id, 'ATTENDED')).status).toBe(200)
    expect((await putStatus(id, 'SCHEDULED')).status).toBe(200)
  })

  it('reject an appointment that moves to them', async () => {
    const { id } = await createAppointment({
      startsAt: at('15:00'),
      endsAt: at('15:30'),
    })
    await block()

    expect((await put(id)).status).toBe(409)
  })

  it('reject one that changes to a blocked practitioner', async () => {
    const { id } = await createAppointment()
    await block(2)

    const response = await put(id, { practitionerId: 2 })

    expect(asMessage(response.body)).toBe(PRACTITIONER_BLOCKED)
  })

  it('reject a cancelled appointment that is scheduled again', async () => {
    const { id } = await createAppointment()
    await putStatus(id, 'CANCELLED_BY_PATIENT')
    await block()

    expect((await putStatus(id, 'SCHEDULED')).status).toBe(409)
    // The reason of the cancellation can still be corrected.
    expect((await putStatus(id, 'CANCELLED_BY_OFFICE')).status).toBe(200)
  })
})

describe('procedures of an appointment', () => {
  const createProcedure = (name: string, isActive = true) =>
    prisma.procedure.create({
      data: { name, price: 25000, durationMinutes: 30, isActive },
    })

  // Their ids are 1 and 2.
  beforeEach(async () => {
    await createProcedure('Obturación')
    await createProcedure('Consulta')
  })

  const both = [
    { procedureId: 1, quantity: 2 },
    { procedureId: 2, quantity: 1 },
  ]

  it('are saved with their quantity and returned by name', async () => {
    const created = await createAppointment({ procedures: both })

    expect(created.procedures).toEqual([
      { procedure: { id: 2, name: 'Consulta' }, quantity: 1 },
      { procedure: { id: 1, name: 'Obturación' }, quantity: 2 },
    ])
  })

  it('do not decide how long the appointment takes', async () => {
    const created = await createAppointment({ procedures: both })

    expect(created.endsAt).toBe('2027-03-10T13:30:00.000Z')
  })

  it('are replaced when the appointment is edited', async () => {
    const { id } = await createAppointment({ procedures: both })

    const response = await put(id, {
      procedures: [{ procedureId: 1, quantity: 3 }],
    })

    expect(asAppointment(response.body).procedures).toEqual([
      { procedure: { id: 1, name: 'Obturación' }, quantity: 3 },
    ])
  })

  it('stay the same when the new time is taken', async () => {
    await createAppointment()
    const created = await createAppointment({
      startsAt: at('12:00'),
      endsAt: at('12:30'),
      procedures: both,
    })

    const response = await put(created.id, { procedures: [] })
    const stored = await request(app).get(`${URL}/${created.id}`)

    expect(response.status).toBe(409)
    expect(asAppointment(stored.body)).toEqual(created)
  })

  it('have to exist', async () => {
    const response = await post({
      procedures: [...both, { procedureId: 99, quantity: 1 }],
    })

    expect(response.status).toBe(400)
    expect(asErrors(response.body)).toEqual({
      procedures: 'Una de las prestaciones elegidas no existe',
    })
  })

  it('have to be active, unless the appointment already has them', async () => {
    const withBoth = await createAppointment({ procedures: both })
    const without = await createAppointment({
      startsAt: at('12:00'),
      endsAt: at('12:30'),
    })
    await prisma.procedure.update({
      where: { id: 1 },
      data: { isActive: false },
    })

    const kept = await put(withBoth.id, { procedures: both })
    const added = await put(without.id, {
      startsAt: at('12:00'),
      endsAt: at('12:30'),
      procedures: both,
    })

    expect(kept.status).toBe(200)
    expect(added.status).toBe(400)
    expect(asErrors(added.body)).toEqual({
      procedures: 'Una de las prestaciones elegidas no está activa',
    })
  })

  it('have a positive quantity in the database', async () => {
    const { id } = await createAppointment()

    await expect(
      prisma.appointmentProcedure.create({
        data: { appointmentId: id, procedureId: 1, quantity: 0 },
      }),
    ).rejects.toThrow('appointment_procedures_quantity_check')
  })
})
