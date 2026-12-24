import { describe, expect, it } from 'vitest'
import { draftAppointmentSchema } from './appointments'

const errorsOf = (start: string, end: string, procedures: unknown = []) => {
  const result = draftAppointmentSchema.safeParse({
    patientId: 1,
    practitionerId: 1,
    chairId: 1,
    startsAt: `2026-12-22T${start}-03:00`,
    endsAt: `2026-12-22T${end}-03:00`,
    procedures,
  })
  return result.error?.issues.map(({ path }) => path.join('.')) ?? []
}

describe('draftAppointmentSchema', () => {
  it.each(['09:15:00', '09:30:00', '09:45:00', '10:00:00', '11:15:00'])(
    'accepts an appointment from 09:00 to %s',
    (end) => {
      expect(errorsOf('09:00:00', end)).toEqual([])
    },
  )

  it.each(['09:05:00', '09:20:00', '09:15:30'])(
    'rejects an appointment from 09:00 to %s',
    (end) => {
      expect(errorsOf('09:00:00', end)).toEqual(['endsAt'])
    },
  )

  it('rejects a start outside the 15 minute steps', () => {
    expect(errorsOf('09:10:00', '09:25:00')).toEqual(['startsAt'])
  })

  it('accepts several procedures', () => {
    const procedures = [
      { procedureId: 1, quantity: 1 },
      { procedureId: 2, quantity: 10 },
    ]
    expect(errorsOf('09:00:00', '09:30:00', procedures)).toEqual([])
  })

  it.each([
    ['procedures', undefined],
    ['procedures.0.procedureId', [{ procedureId: 0, quantity: 1 }]],
    ['procedures.0.quantity', [{ procedureId: 1, quantity: 0 }]],
    ['procedures.0.quantity', [{ procedureId: 1, quantity: 11 }]],
    [
      'procedures',
      [
        { procedureId: 1, quantity: 1 },
        { procedureId: 1, quantity: 2 },
      ],
    ],
  ])('reports %s for the procedures %j', (path, procedures) => {
    // null instead of undefined, which would use the default of errorsOf.
    expect(errorsOf('09:00:00', '09:30:00', procedures ?? null)).toEqual([path])
  })

  it('rejects an appointment without duration', () => {
    expect(errorsOf('09:00:00', '09:00:00')).toEqual(['endsAt'])
  })
})
