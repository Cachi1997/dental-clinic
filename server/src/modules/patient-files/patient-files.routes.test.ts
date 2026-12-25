import { beforeEach, describe, expect, it } from 'vitest'
import {
  addDays,
  auditPageSchema,
  fileMessages,
  MAX_FILE_BYTES,
  patientFileSchema,
  today,
} from '@dental-clinic/shared'
import { app } from '../../app'
import { prisma } from '../../prisma'
import { request } from '../../test/request'

const URL = '/api/patients/1/files'

const PNG = Buffer.from('89504e470d0a1a0a0001', 'hex')
const JPG = Buffer.from('ffd8ffe000104a464946', 'hex')
const PDF = Buffer.from('%PDF-1.7 consent')

const draft = {
  category: 'RADIOGRAPH',
  takenOn: '2026-03-01',
  description: 'Molar 26',
}

type Upload = {
  content?: Buffer
  name?: string
  fields?: Record<string, string>
  url?: string
}

const post = ({
  content = PNG,
  name = 'radiografía 1.png',
  fields = draft,
  url = URL,
}: Upload = {}) =>
  request(app)
    .post(url)
    .field(fields)
    // The type that the browser says is not used.
    .attach('file', content, { filename: name, contentType: 'text/html' })

const list = async (url = URL) =>
  patientFileSchema.array().parse((await request(app).get(url)).body)

const getContent = async (url = `${URL}/1/content`) => {
  const response = await request(app).get(url).responseType('blob')
  return {
    status: response.status,
    headers: response.headers as Record<string, string>,
    content: response.body as Buffer,
  }
}

// The session is of practitioner 1.
beforeEach(async () => {
  const person = { lastName: 'Pérez', documentType: 'DNI' as const }
  await prisma.patient.createMany({
    data: ['1', '2'].map((documentNumber) => ({
      ...person,
      firstName: 'Ana',
      documentNumber,
      phone: '+5491112345678',
      searchText: 'ana perez',
    })),
  })
  await prisma.practitioner.create({
    data: { ...person, firstName: 'Laura', documentNumber: '1' },
  })
  await prisma.user.update({
    where: { id: 1 },
    data: { role: 'PRACTITIONER', practitionerId: 1 },
  })
})

describe('POST /api/patients/:id/files', () => {
  it('saves the file with its data and who uploaded it', async () => {
    const response = await post()

    expect(response.status).toBe(201)
    expect(patientFileSchema.parse(response.body)).toMatchObject({
      ...draft,
      id: 1,
      name: 'radiografía 1.png',
      type: 'image/png',
      size: PNG.length,
      practitioner: { id: 1, firstName: 'Laura', lastName: 'Pérez' },
      voided: null,
    })
  })

  it.each([
    ['image/jpeg', JPG],
    ['image/png', PNG],
    ['application/pdf', PDF],
  ])('finds that it is %s by its content', async (type, content) => {
    await post({ content, name: 'sin tipo' })

    expect((await list())[0]?.type).toBe(type)
  })

  it('accepts the biggest one, and gives it back the same', async () => {
    const content = Buffer.alloc(MAX_FILE_BYTES, 7)
    JPG.copy(content)

    expect((await post({ content })).status).toBe(201)
    const saved = await getContent()
    expect(content.equals(saved.content)).toBe(true)
  })

  it.each([
    [
      'too big',
      Buffer.concat([JPG, Buffer.alloc(MAX_FILE_BYTES)]),
      fileMessages.tooBig,
    ],
    ['empty', Buffer.alloc(0), fileMessages.empty],
    [
      'a web page',
      Buffer.from('<script>alert(1)</script>'),
      fileMessages.wrongType,
    ],
  ])('rejects a file that is %s', async (_name, content, message) => {
    const response = await post({ content, name: 'foto.jpg' })

    expect(response.status).toBe(400)
    expect(response.body).toEqual({ errors: { file: message } })
    expect(await list()).toEqual([])
  })

  it('says everything that is wrong', async () => {
    const response = await request(app)
      .post(URL)
      .field({ category: 'VIDEO', takenOn: addDays(today(), 1) })

    expect(response.status).toBe(400)
    expect(response.body).toEqual({
      errors: {
        category: 'Elegí qué es',
        takenOn: 'La fecha no puede ser futura',
        file: fileMessages.missing,
      },
    })
  })

  it('rejects a body that is not a form', async () => {
    expect((await request(app).post(URL).send(draft)).status).toBe(400)
    expect((await request(app).post(URL)).status).toBe(400)

    const broken = await request(app)
      .post(URL)
      .set('Content-Type', 'multipart/form-data; boundary=x')
      .send('--x\r\nnot a part')
    expect(broken.status).toBe(400)
    const two = await post().attach('file', PNG, 'otra.png')
    expect(two.status).toBe(400)
  })

  it.each([99, 'abc'])('returns 404 for the patient %s', async (id) => {
    const url = `/api/patients/${id}/files`

    expect((await post({ url })).status).toBe(404)
    expect((await request(app).get(url)).status).toBe(404)
  })
})

describe('GET /api/patients/:id/files', () => {
  it('has only the ones of the patient, from the newest', async () => {
    await post({ fields: { ...draft, takenOn: '2025-01-01' }, name: 'old' })
    await post({ name: 'new' })
    await post({ name: 'newer' })

    expect((await list()).map(({ name }) => name)).toEqual([
      'newer',
      'new',
      'old',
    ])
    expect(await list('/api/patients/2/files')).toEqual([])
  })
})

describe('GET /api/patients/:id/files/:id/content', () => {
  it('sends the file in a way that is safe to open', async () => {
    await post({ name: "Pérez (1) 'x'.png" })
    const { status, headers, content } = await getContent()

    expect(status).toBe(200)
    expect(PNG.equals(content)).toBe(true)
    expect(headers).toMatchObject({
      'content-type': 'image/png',
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, no-cache',
      'content-disposition':
        "inline; filename*=UTF-8''P%C3%A9rez%20%281%29%20%27x%27.png",
    })
  })

  it('is not sent again to who has it, but needs the session', async () => {
    await post()
    const url = `${URL}/1/content`
    const { headers } = await getContent()
    const again = () => request(app).get(url).set('If-None-Match', headers.etag)

    expect((await again()).status).toBe(304)
    await prisma.session.deleteMany()
    expect((await again()).status).toBe(401)
  })

  it.each([
    '/api/patients/2/files/1/content',
    `${URL}/2/content`,
    `${URL}/abc/content`,
  ])('returns 404 for %s', async (url) => {
    await post()

    expect((await request(app).get(url)).status).toBe(404)
  })
})

describe('PUT /api/patients/:id/files/:id/void', () => {
  const voidFile = (reason: string, url = URL) =>
    request(app).put(`${url}/1/void`).send({ reason })

  it('keeps the file, with the reason', async () => {
    await post()
    const response = await voidFile('Es de otro paciente')

    expect(response.status).toBe(200)
    expect((await list())[0]?.voided).toEqual({
      on: today(),
      reason: 'Es de otro paciente',
    })
    expect((await getContent()).status).toBe(200)
  })

  it('needs a reason, and happens once', async () => {
    await post()

    expect((await voidFile(' ')).status).toBe(400)
    expect((await voidFile('Repetida')).status).toBe(200)
    expect((await voidFile('Otra vez')).status).toBe(409)
    expect((await list())[0]?.voided?.reason).toBe('Repetida')
  })

  it('returns 404 for the file of another patient', async () => {
    await post()

    expect((await voidFile('x', '/api/patients/2/files')).status).toBe(404)
    expect((await list())[0]?.voided).toBeNull()
  })
})

it('is among the changes of the patient, with who made them', async () => {
  await post()
  await request(app).put(`${URL}/1/void`).send({ reason: 'Repetida' })
  const response = await request(app)
    .get('/api/audit-logs')
    .query({ table: 'patients', recordId: 1 })
  const { logs } = auditPageSchema.parse(response.body)

  expect(logs.slice(0, 2)).toMatchObject([
    {
      tableName: 'patient_files',
      action: 'UPDATE',
      user: { id: 1 },
      newData: { void_reason: 'Repetida' },
    },
    { tableName: 'patient_files', action: 'CREATE', user: { id: 1 } },
  ])
})

it('is not for receptionists', async () => {
  await post()
  await prisma.user.update({
    where: { id: 1 },
    data: { role: 'RECEPTIONIST', practitionerId: null },
  })

  expect((await request(app).get(URL)).status).toBe(403)
  expect((await getContent()).status).toBe(403)
  expect((await post()).status).toBe(403)
})

describe('the tables', () => {
  it('reject any other change', async () => {
    await post()
    const where = { id: 1 }
    const message = 'cannot be changed or deleted'
    const voided = { voidedOn: new Date(today()), voidReason: 'x' }

    await expect(
      prisma.patientFile.update({ where, data: { ...voided, name: 'x' } }),
    ).rejects.toThrow(message)
    await expect(
      prisma.patientFileContent.update({
        where: { fileId: 1 },
        data: { content: new Uint8Array(1) },
      }),
    ).rejects.toThrow(message)
    await expect(
      prisma.patientFileContent.delete({ where: { fileId: 1 } }),
    ).rejects.toThrow(message)
    await expect(prisma.patientFile.delete({ where })).rejects.toThrow()

    await prisma.patientFile.update({ where, data: voided })
    await expect(
      prisma.patientFile.update({
        where,
        data: { voidedOn: null, voidReason: null },
      }),
    ).rejects.toThrow(message)
  })
})
