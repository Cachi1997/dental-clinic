import { Router } from 'express'
import type { ClinicExport } from '@dental-clinic/shared'
import { listAllAppointments } from '../appointments/appointments.service'
import { listAllPatients } from '../patients/patients.service'
import { listTreatmentPlans } from '../treatment-plans/treatment-plans.service'

// app.ts lets only practitioners in.
export const exportsRouter = Router()

exportsRouter.get('/', async (_req, res) => {
  const [patients, appointments, treatmentPlans] = await Promise.all([
    listAllPatients(),
    listAllAppointments(),
    listTreatmentPlans(),
  ])
  res.json({ patients, appointments, treatmentPlans } satisfies ClinicExport)
})
