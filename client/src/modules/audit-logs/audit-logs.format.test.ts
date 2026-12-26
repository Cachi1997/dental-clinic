import { describe, expect, it } from 'vitest'
import type { AuditLog } from '@dental-clinic/shared'
import { formatChanges, formatRecord } from './audit-logs.format'

const log = (overrides: Partial<AuditLog>): AuditLog => ({
  id: 1,
  occurredAt: '2026-12-24T12:00:00.000Z',
  user: null,
  tableName: 'appointments',
  recordId: 3,
  action: 'UPDATE',
  oldData: null,
  newData: null,
  ...overrides,
})

const names = {
  patient_id: { 1: 'Pérez, Ana' },
  insurer_id: { 2: 'OSDE' },
  insurance_plan_id: { 3: 'OSDE 210' },
}

describe('formatChanges', () => {
  it('has only what changed, as people read it', () => {
    const oldData = {
      id: 3,
      patient_id: 1,
      starts_at: '2026-12-24T12:00:00+00:00',
      status: 'SCHEDULED',
      chair_id: 1,
    }
    const newData = {
      ...oldData,
      starts_at: '2026-12-25T01:30:00+00:00',
      status: 'NO_SHOW',
      chair_id: 9,
    }

    expect(formatChanges(log({ oldData, newData }), names)).toEqual([
      {
        label: 'Empieza',
        before: '24/12/2026 09:00',
        after: '24/12/2026 22:30',
      },
      { label: 'Estado', before: 'Programado', after: 'Ausente' },
      { label: 'Sillón', before: 'N.º 1', after: 'N.º 9' },
    ])
  })

  it('leaves out what a new record does not have', () => {
    const newData = { id: 1, patient_id: 1, reason: null, is_active: false }

    expect(formatChanges(log({ newData }), names)).toEqual([
      { label: 'Paciente', before: null, after: 'Pérez, Ana' },
      { label: 'Activo', before: null, after: 'No' },
    ])
  })

  it('writes prices, percentages, dates and hours', () => {
    const newData = {
      amount: 25000.5,
      coverage_percentage: 12.5,
      paid_on: '2026-12-24',
      start_minute: 570,
    }

    expect(
      formatChanges(log({ newData }), names).map(({ after }) => after),
    ).toEqual(['$\u00a025.000,50', '12,5 %', '24/12/2026', '09:30'])
  })

  it('says that a password changed', () => {
    const oldData = { username: 'laura' }
    const newData = { ...oldData, password_changed: true }

    expect(formatChanges(log({ oldData, newData }), names)).toEqual([
      { label: 'Contraseña', before: null, after: 'cambiada' },
    ])
  })
})

it.each<[string, Partial<AuditLog>]>([
  ['Turno N.º 3: Pérez, Ana', { newData: { patient_id: 1 } }],
  ['Pago del presupuesto N.º 3', { tableName: 'payments', newData: {} }],
  ['Cobertura del plan: OSDE 210', { tableName: 'coverages', oldData: {} }],
  [
    'Plan: OSDE 310',
    { tableName: 'insurance_plans', newData: { insurer_id: 2, code: '310' } },
  ],
  ['Sillón 4', { tableName: 'chairs', newData: { number: 4 } }],
  [
    'Usuario: Galiano, Laura',
    {
      tableName: 'users',
      newData: { first_name: 'Laura', last_name: 'Galiano' },
    },
  ],
  [
    'Historia clínica de Pérez, Ana',
    { action: 'EXPORT', tableName: 'patients', recordId: 1 },
  ],
  [
    'Datos del consultorio en Excel',
    { action: 'EXPORT', tableName: null, recordId: null },
  ],
])('names the record %s', (title, overrides) => {
  expect(formatRecord(log(overrides), names)).toBe(title)
})
