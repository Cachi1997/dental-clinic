import { z } from 'zod'
import { idSchema, momentSchema } from './common'
import { userSchema } from './users'

export const auditTables = [
  'patients',
  'patient_files',
  'appointments',
  'appointment_procedures',
  'treatment_plans',
  'treatment_plan_items',
  'payments',
  'practitioners',
  'chairs',
  'opening_profiles',
  'opening_ranges',
  'schedule_blocks',
  'procedures',
  'insurers',
  'insurer_payments',
  'insurer_payment_items',
  'insurance_plans',
  'coverages',
  'users',
] as const

export const auditTableSchema = z.enum(auditTables)
export const auditActionSchema = z.enum([
  'CREATE',
  'UPDATE',
  'DELETE',
  // Somebody took a copy of the data.
  'EXPORT',
])

// A row of the table, with the names of its columns.
const rowSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean(), z.null()]),
)

export const auditLogSchema = z.object({
  id: idSchema,
  occurredAt: momentSchema('Fecha inválida'),
  // Null when it was not made from the app.
  user: userSchema
    .pick({ id: true, firstName: true, lastName: true })
    .nullable(),
  // Both are null for an export of the whole clinic. The one of a patient is
  // the copy of their clinical history.
  tableName: auditTableSchema.nullable(),
  // What belongs to another record, such as a payment, has the id of that one.
  recordId: idSchema.nullable(),
  action: auditActionSchema,
  oldData: rowSchema.nullable(),
  newData: rowSchema.nullable(),
})

export const auditPageSchema = z.object({
  logs: z.array(auditLogSchema),
  // What the ids of the rows are, as in { patient_id: { 3: 'Pérez, Ana' } }.
  names: z.record(z.string(), z.record(z.string(), z.string())),
  hasMore: z.boolean(),
})

export type AuditTable = z.infer<typeof auditTableSchema>
export type AuditAction = z.infer<typeof auditActionSchema>
export type AuditRow = z.infer<typeof rowSchema>
export type AuditLog = z.infer<typeof auditLogSchema>
export type AuditPage = z.infer<typeof auditPageSchema>
