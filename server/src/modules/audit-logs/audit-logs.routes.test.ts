import { beforeEach, describe, expect, it } from 'vitest'
import {
  auditPageSchema,
  auditTables,
  today,
  weekdays,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { runAsUser } from '../../lib/current-user'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

// User 1 makes the requests, as practitioner 1.
beforeEach(async () => {
  await prisma.practitioner.create({
    data: {
      firstName: 'Laura',
      lastName: 'Galiano',
      documentType: 'DNI',
      documentNumber: '1',
    },
  })
  await prisma.user.update({
    where: { id: 1 },
    data: { role: 'PRACTITIONER', practitionerId: 1 },
  })
  await prisma.procedure.createMany({
    data: ['Limpieza', 'Obturación', 'Endodoncia'].map((name) => ({
      name,
      price: 1000,
      durationMinutes: 30,
    })),
  })
})

const patient = {
  firstName: 'Ana',
  lastName: 'Pérez',
  documentType: 'DNI',
  documentNumber: '20111222',
  phone: '1112345678',
}

const getPage = async (query: Record<string, string | number> = {}) => {
  const response = await request(app).get('/api/audit-logs').query(query)
  expect(response.status).toBe(200)
  return auditPageSchema.parse(response.body)
}

const getLogs = async (table: string, recordId?: number) =>
  (await getPage({ table, ...(recordId && { recordId }) })).logs

describe('what is stored', () => {
  it('has who, when and the data before and after', async () => {
    const before = Date.now()
    await request(app).post('/api/patients').send(patient)
    await request(app)
      .put('/api/patients/1')
      .send({ ...patient, firstName: 'Anabel' })
    const [updated, created] = await getLogs('patients')

    expect(created).toMatchObject({
      action: 'CREATE',
      recordId: 1,
      user: { id: 1, firstName: 'Carla' },
      oldData: null,
      newData: { first_name: 'Ana', document_number: '20111222' },
    })
    // The database writes this one. The clocks can differ a little.
    const elapsed = Date.parse(created.occurredAt) - before
    expect(Math.abs(elapsed)).toBeLessThan(10_000)
    expect(updated).toMatchObject({
      action: 'UPDATE',
      oldData: { first_name: 'Ana' },
      newData: { first_name: 'Anabel' },
    })
    expect(Object.keys(updated?.newData ?? {})).not.toContain('search_text')
  })

  it('has what is deleted', async () => {
    await request(app).post('/api/schedule-blocks').send({
      practitionerId: 1,
      startsAt: '2027-01-04T09:00:00-03:00',
      endsAt: '2027-01-04T12:00:00-03:00',
      reason: 'Congreso',
    })
    await request(app).delete('/api/schedule-blocks/1')

    expect((await getLogs('schedule_blocks'))[0]).toMatchObject({
      action: 'DELETE',
      user: { id: 1 },
      oldData: { reason: 'Congreso' },
      newData: null,
    })
  })

  it('has nothing when nothing changes or it is rejected', async () => {
    await request(app).post('/api/patients').send(patient)
    await request(app).put('/api/patients/1').send(patient)
    await request(app).post('/api/patients').send(patient)

    expect(await getLogs('patients')).toHaveLength(1)
  })

  it('is undone with the change', async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.chair.create({ data: { number: 1 } })
        throw new Error('stop')
      }),
    ).rejects.toThrow('stop')

    expect(await getLogs('chairs')).toEqual([])
  })

  it('says that a password changed, without the hashes', async () => {
    await prisma.user.update({
      where: { id: 1 },
      data: { passwordHash: 'another secret' },
    })
    const page = await getPage({ table: 'users' })

    expect(page.logs[0]).toMatchObject({
      action: 'UPDATE',
      user: null,
      newData: { password_changed: true },
    })
    expect(JSON.stringify(page)).not.toMatch(/password_hash|secret|nobody logs/)
  })

  it('does not mix the users that work at the same time', async () => {
    const { id: otherId } = await prisma.user.create({
      data: {
        username: 'otra',
        passwordHash: 'x',
        role: 'RECEPTIONIST',
        firstName: 'Otra',
        lastName: 'Persona',
      },
    })
    // More than the connections of the pool, half of them in transactions.
    await Promise.all(
      Array.from({ length: 40 }, (_, index) => {
        const number = index + 1
        const data = { number, location: String(number % 2 ? 1 : otherId) }
        return new Promise<void>((resolve, reject) =>
          runAsUser(number % 2 ? 1 : otherId, () => {
            const write =
              number % 4 < 2
                ? prisma.chair.create({ data })
                : prisma.$transaction((tx) => tx.chair.create({ data }))
            write.then(() => resolve(), reject)
          }),
        )
      }),
    )
    const logs = await getLogs('chairs')

    expect(logs).toHaveLength(40)
    for (const { user, newData } of logs) {
      expect(String(user?.id)).toBe(newData?.location)
    }
  })

  it('is written for every table that has to be', async () => {
    const triggers = await prisma.$queryRaw<{ name: string }[]>`
      SELECT event_object_table AS name FROM information_schema.triggers
      WHERE trigger_name LIKE '%\\_audit' GROUP BY 1`
    const tables = await prisma.$queryRaw<{ name: string }[]>`
      SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public'`
    // Adding a table without deciding if it is audited breaks this test.
    const others = [
      '_prisma_migrations',
      'audit_logs',
      'clinical_notes',
      'patient_file_contents',
      'sessions',
      'teeth',
      'tooth_records',
    ]

    const names = triggers.map(({ name }) => name).sort()
    expect(names).toEqual([...auditTables].sort())
    expect(tables.map(({ name }) => name).sort()).toEqual(
      [...auditTables, ...others].sort(),
    )
  })

  it('cannot be changed or deleted', async () => {
    const message = 'audit logs cannot be changed'
    const where = { id: 1 }

    await expect(
      prisma.auditLog.update({ where, data: { userId: null } }),
    ).rejects.toThrow(message)
    await expect(prisma.auditLog.delete({ where })).rejects.toThrow(message)
  })
})

describe('lists that are replaced', () => {
  it('has only the coverages that change', async () => {
    await prisma.insurer.create({
      data: { name: 'OSDE', insurancePlans: { create: { code: '210' } } },
    })
    const save = (coverages: [id: number, percentage: number][]) =>
      request(app)
        .put('/api/insurers/1/plans/1/coverages')
        .send({
          coverages: coverages.map(([procedureId, coveragePercentage]) => ({
            procedureId,
            coveragePercentage,
            coverageAmount: null,
          })),
        })
    await save([
      [1, 50],
      [2, 50],
    ])
    const response = await save([
      [1, 50],
      [2, 80],
      [3, 10],
    ])
    const logs = (await getLogs('coverages', 1)).slice(0, -2)

    expect(response.status).toBe(200)
    expect(
      logs.map(({ action, newData }) => [action, newData?.procedure_id]).sort(),
    ).toEqual([
      ['CREATE', 3],
      ['UPDATE', 2],
    ])
  })

  it('has only the opening hours that change', async () => {
    const draft = (end: string) => ({
      name: 'Verano',
      practitionerId: 1,
      startsOn: null,
      endsOn: null,
      days: weekdays.map((weekday) => ({
        weekday,
        ranges:
          weekday === 1
            ? [{ start: '09:00', end: '12:00' }]
            : weekday === 2
              ? [{ start: '09:00', end }]
              : [],
      })),
    })
    await request(app).post('/api/opening-profiles').send(draft('12:00'))
    const response = await request(app)
      .put('/api/opening-profiles/1')
      .send(draft('13:00'))
    const logs = await getLogs('opening_ranges', 1)

    expect(response.status).toBe(200)
    expect(
      logs.map(({ action, newData, oldData }) => [
        action,
        (newData ?? oldData)?.weekday,
      ]),
    ).toEqual([
      ['CREATE', 2],
      ['DELETE', 2],
      ['CREATE', 2],
      ['CREATE', 1],
    ])
  })
})

describe('GET /api/audit-logs', () => {
  it('includes what belongs to the record, and names the ids', async () => {
    await request(app).post('/api/patients').send(patient)
    await prisma.treatmentPlan.create({
      data: {
        patientId: 1,
        practitionerId: 1,
        createdOn: new Date(today()),
        items: { create: { procedureId: 2, unitPrice: 1000 } },
        payments: {
          create: { amount: 10, method: 'CASH', paidOn: new Date(today()) },
        },
      },
    })
    const page = await getPage({ table: 'treatment_plans', recordId: 1 })

    expect(page.logs.map(({ tableName }) => tableName).sort()).toEqual([
      'payments',
      'treatment_plan_items',
      'treatment_plans',
    ])
    expect(page.names).toMatchObject({
      patient_id: { 1: 'Pérez, Ana' },
      practitioner_id: { 1: 'Galiano, Laura' },
      procedure_id: { 2: 'Obturación' },
    })
    expect(
      (await getPage({ table: 'treatment_plans', recordId: 2 })).logs,
    ).toEqual([])
  })

  it('gives 50 at a time, from the last one', async () => {
    await prisma.chair.createMany({
      data: Array.from({ length: 51 }, (_, index) => ({ number: index + 1 })),
    })
    const first = await getPage({ table: 'chairs' })
    const last = await getPage({
      table: 'chairs',
      before: first.logs.at(-1)!.id,
    })

    expect(first.logs).toHaveLength(50)
    expect(first.hasMore).toBe(true)
    expect(last.logs.map(({ newData }) => newData?.number)).toEqual([1])
    expect(last.hasMore).toBe(false)
  })

  it.each([{ table: 'sessions' }, { recordId: 'abc' }, { before: 0 }])(
    'rejects the filter %j',
    async (query) => {
      const response = await request(app).get('/api/audit-logs').query(query)

      expect(response.status).toBe(400)
    },
  )

  it('is not for receptionists', async () => {
    await prisma.user.update({
      where: { id: 1 },
      data: { role: 'RECEPTIONIST', practitionerId: null },
    })

    expect((await request(app).get('/api/audit-logs')).status).toBe(403)
  })
})
