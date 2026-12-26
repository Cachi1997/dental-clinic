import { z } from 'zod'
import { appointmentSchema } from './appointments'
import { clinicalNoteSchema } from './clinical-notes'
import { patientSchema } from './patients'
import { toothRecordSchema } from './tooth-records'
import { treatmentPlanSchema } from './treatment-plans'

// What the clinic takes with it, for a spreadsheet. The payments come in their
// plans.
export const clinicExportSchema = z.object({
  patients: z.array(patientSchema),
  appointments: z.array(appointmentSchema),
  treatmentPlans: z.array(treatmentPlanSchema),
})

// The copy of a clinical history that a patient can ask for.
export const historyExportSchema = z.object({
  patient: patientSchema,
  notes: z.array(clinicalNoteSchema),
  records: z.array(toothRecordSchema),
})

export type ClinicExport = z.infer<typeof clinicExportSchema>
export type HistoryExport = z.infer<typeof historyExportSchema>
