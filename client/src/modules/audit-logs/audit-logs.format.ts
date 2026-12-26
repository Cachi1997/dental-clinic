import {
  clinicDate,
  clinicTime,
  formatMinutes,
  type AuditAction,
  type AuditLog,
  type AuditPage,
  type AuditRow,
  type AuditTable,
} from '@dental-clinic/shared'
import { formatDate } from '../../lib/format-date'
import { documentLabels } from '../../lib/format-document'
import { formatPrice } from '../../lib/price'
import { statusLabels as appointmentStatuses } from '../appointments/appointments.format'
import { weekdayNames } from '../opening-profiles/opening-profiles.format'
import { methodLabels } from '../payments/payments.format'
import { statusLabels as planStatuses } from '../treatment-plans/treatment-plans.format'
import { categoryLabels } from '../patient-files/patient-files.format'
import { roleLabels } from '../users/users.format'

type Names = AuditPage['names']
type Value = AuditRow[string]

export const tableLabels: Record<AuditTable, string> = {
  appointments: 'Turno',
  appointment_procedures: 'Prestación del turno',
  patients: 'Paciente',
  patient_files: 'Archivo',
  treatment_plans: 'Presupuesto',
  treatment_plan_items: 'Prestación del presupuesto',
  payments: 'Pago del presupuesto',
  practitioners: 'Profesional',
  chairs: 'Sillón',
  opening_profiles: 'Horario',
  opening_ranges: 'Franja del horario',
  schedule_blocks: 'Bloqueo',
  procedures: 'Prestación',
  insurers: 'Obra social',
  insurer_payments: 'Pago de obra social',
  insurer_payment_items: 'Trabajo del pago de obra social',
  insurance_plans: 'Plan',
  coverages: 'Cobertura del plan',
  users: 'Usuario',
}

export const actionLabels: Record<AuditAction, string> = {
  CREATE: 'Alta',
  UPDATE: 'Cambio',
  DELETE: 'Baja',
  EXPORT: 'Copia',
}

const columnLabels: Record<string, string> = {
  address: 'Dirección',
  agreement_since: 'Convenio desde',
  alert: 'Alerta',
  amount: 'Monto',
  approved_on: 'Aprobado el',
  birth_date: 'Fecha de nacimiento',
  category: 'Qué es',
  chair_id: 'Sillón',
  code: 'Código',
  completed_on: 'Finalizado el',
  coverage_amount: 'Cubre',
  coverage_percentage: 'Porcentaje que cubre',
  created_on: 'Fecha',
  description: 'Descripción',
  document_number: 'Número de documento',
  document_type: 'Tipo de documento',
  duration_minutes: 'Duración en minutos',
  email: 'Email',
  end_minute: 'Hasta',
  ends_at: 'Termina',
  ends_on: 'Hasta el',
  first_name: 'Nombre',
  guardian: 'Responsable',
  has_agreement: 'Tiene convenio',
  insurance_plan_id: 'Plan',
  insurer_id: 'Obra social',
  is_active: 'Activo',
  is_default: 'Es el habitual',
  is_final: 'Cerrado',
  last_name: 'Apellido',
  license_number: 'Matrícula',
  location: 'Ubicación',
  member_number: 'Número de afiliado',
  method: 'Medio de pago',
  name: 'Nombre',
  number: 'Número',
  paid_on: 'Fecha de pago',
  password_changed: 'Contraseña',
  patient_id: 'Paciente',
  performed_on: 'Realizada el',
  phone: 'Teléfono',
  practitioner_id: 'Profesional',
  price: 'Precio',
  procedure_id: 'Prestación',
  quantity: 'Cantidad',
  reason: 'Motivo',
  reference: 'Número de liquidación',
  rejected_on: 'Rechazado el',
  role: 'Rol',
  start_minute: 'Desde',
  starts_at: 'Empieza',
  starts_on: 'Desde el',
  status: 'Estado',
  treatment_plan_item_id: 'Trabajo',
  taken_on: 'Fecha del archivo',
  unit_price: 'Precio',
  uploaded_at: 'Subido el',
  username: 'Usuario',
  void_reason: 'Motivo de la anulación',
  voided_on: 'Anulado el',
  weekday: 'Día',
}

// Numbers that say nothing to who reads them. The title already has the record.
const hidden = new Set([
  'id',
  'treatment_plan_id',
  'insurer_payment_id',
  'appointment_id',
  'profile_id',
  'series_id',
  'mime_type',
  'size_bytes',
])

const codeLabels: Record<string, Record<string, string>> = {
  category: categoryLabels,
  document_type: documentLabels,
  method: methodLabels,
  role: roleLabels,
  status: { ...appointmentStatuses, ...planStatuses },
  weekday: weekdayNames,
}

const formatValue = (column: string, value: Value, names: Names) => {
  if (value === null) return null
  const text = String(value)
  if (column === 'password_changed') return 'cambiada'
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (column in codeLabels) return codeLabels[column][text] ?? text
  if (column.endsWith('_id')) return names[column]?.[text] ?? `N.º ${text}`
  if (column === 'coverage_percentage') return `${text.replace('.', ',')} %`
  if (/price$|amount$/.test(column)) return formatPrice(Number(value))
  if (column.endsWith('_minute')) return formatMinutes(Number(value))
  if (column.endsWith('_at')) {
    // The database writes them with its own offset.
    const moment = new Date(text).toISOString()
    return `${formatDate(clinicDate(moment))} ${clinicTime(moment)}`
  }
  if (/_on$|_since$|_date$/.test(column)) return formatDate(text)
  return text
}

export type AuditChange = {
  label: string
  before: string | null
  after: string | null
}

// The values that changed. For a new or a deleted record, the ones that it had.
export const formatChanges = (
  { oldData, newData }: AuditLog,
  names: Names,
): AuditChange[] => {
  const columns = Object.keys({ ...oldData, ...newData })
  return columns
    .filter((column) => !hidden.has(column))
    .filter(
      (column) => (oldData?.[column] ?? null) !== (newData?.[column] ?? null),
    )
    .map((column) => ({
      label: columnLabels[column] ?? column,
      before: formatValue(column, oldData?.[column] ?? null, names),
      after: formatValue(column, newData?.[column] ?? null, names),
    }))
}

// What the change is about, as 'Paciente: Pérez, Ana' or 'Turno N.º 3: Pérez, Ana'.
export const formatRecord = (
  { action, tableName, recordId, oldData, newData }: AuditLog,
  names: Names,
) => {
  const row = newData ?? oldData ?? {}
  if (tableName === null) return 'Datos del consultorio en Excel'
  if (action === 'EXPORT') {
    return `Historia clínica de ${names.patient_id?.[String(recordId)] ?? `N.º ${recordId}`}`
  }
  const label = tableLabels[tableName]
  if (tableName === 'coverages') {
    return `${label}: ${names.insurance_plan_id?.[String(recordId)] ?? recordId}`
  }
  if (tableName === 'insurance_plans') {
    return `${label}: ${names.insurer_id?.[String(row.insurer_id)] ?? ''} ${row.code}`
  }
  if (tableName === 'chairs') return `${label} ${row.number}`
  if (row.last_name) return `${label}: ${row.last_name}, ${row.first_name}`
  if (row.name) return `${label}: ${row.name}`
  const owner =
    names.patient_id?.[String(row.patient_id)] ??
    names.insurer_id?.[String(row.insurer_id)]
  return `${label} N.º ${recordId}${owner ? `: ${owner}` : ''}`
}
