import type { CellObject, Sheet } from 'write-excel-file/browser'
import {
  clinicDate,
  clinicTime,
  patientShare,
  toCents,
  type ClinicExport,
} from '@dental-clinic/shared'
import { documentLabels } from '../../lib/format-document'
import { statusLabels as appointmentStatuses } from '../appointments/appointments.format'
import { formatPhone } from '../patients/patients.format'
import { methodLabels } from '../payments/payments.format'
import { statusLabels as planStatuses } from '../treatment-plans/treatment-plans.format'

type Cell = CellObject | null

// The type says that it is text. A name such as "=1+1" would not run as a
// formula.
const text = (value: string | null): Cell =>
  value === null ? null : { value, type: String }

const integer = (value: number): Cell => ({ value, type: Number })

const money = (value: number): Cell => ({
  value,
  type: Number,
  format: '#,##0.00',
})

// A 'YYYY-MM-DD' day as a real date, so it can be sorted and filtered.
const day = (value: string | null): Cell =>
  value === null
    ? null
    : { value: new Date(value), type: Date, format: 'dd/mm/yyyy' }

type Column<T> = [header: string, width: number, cell: (row: T) => Cell]

const toSheet = <T>(name: string, columns: Column<T>[], rows: T[]) => ({
  sheet: name,
  columns: columns.map(([, width]) => ({ width })),
  stickyRowsCount: 1,
  data: [
    columns.map(([header]) => ({
      value: header,
      type: String,
      fontWeight: 'bold' as const,
    })),
    ...rows.map((row) => columns.map(([, , cell]) => cell(row))),
  ],
})

type Person = { firstName: string; lastName: string }

const fullName = ({ firstName, lastName }: Person) =>
  text(`${lastName}, ${firstName}`)

// The number says who it is when two patients have the same name.
const patientColumns: Column<{ patient: Person & { id: number } }>[] = [
  ['N.º de paciente', 15, ({ patient }) => integer(patient.id)],
  ['Paciente', 28, ({ patient }) => fullName(patient)],
]

export const toSheets = ({
  patients,
  appointments,
  treatmentPlans,
}: ClinicExport): Sheet<Blob>[] => [
  toSheet(
    'Pacientes',
    [
      ['N.º de paciente', 15, ({ id }) => integer(id)],
      ['Apellido', 20, ({ lastName }) => text(lastName)],
      ['Nombre', 20, ({ firstName }) => text(firstName)],
      ['Documento', 12, (item) => text(documentLabels[item.documentType])],
      ['Número', 14, ({ documentNumber }) => text(documentNumber)],
      ['Nacimiento', 12, ({ birthDate }) => day(birthDate)],
      ['Teléfono', 18, ({ phone }) => text(formatPhone(phone))],
      ['Email', 28, ({ email }) => text(email)],
      ['Dirección', 28, ({ address }) => text(address)],
      ['Responsable', 24, ({ guardian }) => text(guardian)],
      [
        'Obra social',
        20,
        ({ insurancePlan }) => text(insurancePlan?.insurer.name ?? null),
      ],
      ['Plan', 14, ({ insurancePlan }) => text(insurancePlan?.code ?? null)],
      ['N.º de afiliado', 18, ({ memberNumber }) => text(memberNumber)],
      ['Alerta', 40, ({ alert }) => text(alert)],
    ],
    patients,
  ),
  toSheet(
    'Turnos',
    [
      ['Fecha', 12, ({ startsAt }) => day(clinicDate(startsAt))],
      ['Desde', 8, ({ startsAt }) => text(clinicTime(startsAt))],
      ['Hasta', 8, ({ endsAt }) => text(clinicTime(endsAt))],
      ...patientColumns,
      ['Profesional', 24, ({ practitioner }) => fullName(practitioner)],
      ['Sillón', 8, ({ chair }) => integer(chair.number)],
      [
        'Prestaciones',
        36,
        ({ procedures }) =>
          text(
            procedures
              .map(({ procedure, quantity }) =>
                quantity === 1
                  ? procedure.name
                  : `${procedure.name} (${quantity})`,
              )
              .join(', ') || null,
          ),
      ],
      ['Estado', 28, ({ status }) => text(appointmentStatuses[status])],
    ],
    appointments,
  ),
  // A row for each procedure of a plan.
  toSheet(
    'Presupuestos',
    [
      ['N.º de presupuesto', 18, ({ plan }) => integer(plan.id)],
      ['Fecha', 12, ({ plan }) => day(plan.createdOn)],
      ...patientColumns,
      ['Profesional', 24, ({ plan }) => fullName(plan.practitioner)],
      ['Estado', 12, ({ plan }) => text(planStatuses[plan.status])],
      ['Prestación', 28, ({ item }) => text(item.procedure.name)],
      ['Precio', 14, ({ item }) => money(item.unitPrice)],
      [
        'Cubre la obra social',
        20,
        ({ item, share }) => money(toCents(item.unitPrice - share)),
      ],
      ['Paga el paciente', 18, ({ share }) => money(share)],
      ['Realizada el', 13, ({ item }) => day(item.performedOn)],
    ],
    treatmentPlans.flatMap((plan) =>
      plan.items.map((item) => ({
        plan,
        patient: plan.patient,
        item,
        share: patientShare(item.unitPrice, item),
      })),
    ),
  ),
  toSheet(
    'Pagos de pacientes',
    [
      ['Fecha', 12, ({ payment }) => day(payment.paidOn)],
      ['N.º de presupuesto', 18, ({ plan }) => integer(plan.id)],
      ...patientColumns,
      ['Monto', 14, ({ payment }) => money(payment.amount)],
      [
        'Medio de pago',
        20,
        ({ payment }) => text(methodLabels[payment.method]),
      ],
      ['Anulado el', 12, ({ payment }) => day(payment.voidedOn)],
    ],
    treatmentPlans
      .flatMap((plan) =>
        plan.payments.map((payment) => ({
          plan,
          patient: plan.patient,
          payment,
        })),
      )
      .sort((a, b) => a.payment.paidOn.localeCompare(b.payment.paidOn)),
  ),
]
