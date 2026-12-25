import { describe, expect, it } from 'vitest'
import type { ClinicExport } from '@dental-clinic/shared'
import { toSheets } from './export-sheets'

const patient = { id: 7, firstName: 'Ana', lastName: 'Pérez' }
const practitioner = { id: 1, firstName: 'Laura', lastName: 'Galiano' }
const procedure = { id: 1, name: 'Endodoncia' }

const data: ClinicExport = {
  patients: [
    {
      ...patient,
      documentType: 'DNI',
      documentNumber: '30123456',
      birthDate: '1990-05-20',
      phone: '+5491155556666',
      email: null,
      address: '=1+1',
      guardian: null,
      insurancePlanId: 1,
      insurancePlan: { code: '310', insurer: { id: 1, name: 'OSDE' } },
      memberNumber: '001',
      alert: null,
    },
  ],
  appointments: [
    {
      id: 1,
      // The day after in UTC.
      startsAt: '2027-01-08T00:00:00.000Z',
      endsAt: '2027-01-08T00:30:00.000Z',
      status: 'ATTENDED',
      patient: { ...patient, phone: '+5491155556666' },
      practitioner,
      chair: { id: 1, number: 2 },
      procedures: [
        { procedure, quantity: 1 },
        { procedure: { id: 2, name: 'Obturación' }, quantity: 2 },
      ],
    },
  ],
  treatmentPlans: [
    {
      id: 3,
      status: 'APPROVED',
      createdOn: '2027-01-05',
      approvedOn: '2027-01-05',
      rejectedOn: null,
      completedOn: null,
      voidedOn: null,
      patient,
      practitioner: { ...practitioner, licenseNumber: null },
      items: [
        {
          id: 1,
          procedure,
          unitPrice: 1000.5,
          coveragePercentage: 30,
          coverageAmount: null,
          performedOn: null,
        },
      ],
      payments: [
        {
          id: 2,
          amount: 500,
          method: 'CASH',
          paidOn: '2027-01-09',
          voidedOn: null,
        },
        {
          id: 1,
          amount: 100,
          method: 'TRANSFER',
          paidOn: '2027-01-06',
          voidedOn: '2027-01-07',
        },
      ],
    },
  ],
}

// Each row of a sheet as { header: value }.
const readSheet = (source: ClinicExport, name: string) => {
  const sheet = toSheets(source).find((item) => item.sheet === name)
  const [headers = [], ...rows] = (sheet?.data ?? []) as ({
    value?: unknown
  } | null)[][]
  return rows.map((row) =>
    Object.fromEntries(
      row.map((cell, index) => [
        String(headers[index]?.value),
        cell?.value ?? null,
      ]),
    ),
  )
}

describe('toSheets', () => {
  it('writes the patients', () => {
    expect(readSheet(data, 'Pacientes')).toEqual([
      {
        'N.º de paciente': 7,
        Apellido: 'Pérez',
        Nombre: 'Ana',
        Documento: 'DNI',
        Número: '30123456',
        Nacimiento: new Date('1990-05-20'),
        Teléfono: '11 5555-6666',
        Email: null,
        Dirección: '=1+1',
        Responsable: null,
        'Obra social': 'OSDE',
        Plan: '310',
        'N.º de afiliado': '001',
        Alerta: null,
      },
    ])
  })

  it('writes the appointments with the day and the time of the clinic', () => {
    expect(readSheet(data, 'Turnos')).toEqual([
      {
        Fecha: new Date('2027-01-07'),
        Desde: '21:00',
        Hasta: '21:30',
        'N.º de paciente': 7,
        Paciente: 'Pérez, Ana',
        Profesional: 'Galiano, Laura',
        Sillón: 2,
        Prestaciones: 'Endodoncia, Obturación (2)',
        Estado: 'Asistió',
      },
    ])
  })

  it('writes who pays each procedure', () => {
    expect(readSheet(data, 'Presupuestos')).toMatchObject([
      {
        'N.º de presupuesto': 3,
        Estado: 'Aprobado',
        Prestación: 'Endodoncia',
        Precio: 1000.5,
        'Cubre la obra social': 300.15,
        'Paga el paciente': 700.35,
        'Realizada el': null,
      },
    ])
  })

  it('writes the payments by date, also the voided ones', () => {
    expect(readSheet(data, 'Pagos de pacientes')).toMatchObject([
      { Monto: 100, 'Anulado el': new Date('2027-01-07') },
      { Monto: 500, 'Medio de pago': 'Efectivo', 'Anulado el': null },
    ])
  })

  it('keeps the headers when there is nothing', () => {
    const sheets = toSheets({
      patients: [],
      appointments: [],
      treatmentPlans: [],
    })

    expect(sheets.map(({ data }) => data.length)).toEqual([1, 1, 1, 1])
  })
})
