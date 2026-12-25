import { z } from 'zod'
import { appointmentSchema } from './appointments'
import { patientSchema } from './patients'
import { treatmentPlanSchema } from './treatment-plans'

// What the clinic takes with it, for a spreadsheet. The payments come in their
// plans.
export const clinicExportSchema = z.object({
  patients: z.array(patientSchema),
  appointments: z.array(appointmentSchema),
  treatmentPlans: z.array(treatmentPlanSchema),
})

export type ClinicExport = z.infer<typeof clinicExportSchema>
