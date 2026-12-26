import { Router } from 'express'
import type { ClinicExport, HistoryExport } from '@dental-clinic/shared'
import { parseId } from '../../lib/validation'
import { listAllAppointments } from '../appointments/appointments.service'
import { logExport } from '../audit-logs/audit-logs.service'
import { listClinicalNotes } from '../clinical-notes/clinical-notes.service'
import { findPatient, listAllPatients } from '../patients/patients.service'
import { listToothRecords } from '../tooth-records/tooth-records.service'
import { listTreatmentPlans } from '../treatment-plans/treatment-plans.service'

// What leaves the system. They are POST because each one is logged. app.ts lets
// only practitioners in.
export const exportsRouter = Router()

exportsRouter.post('/clinic', async (_req, res) => {
  const [patients, appointments, treatmentPlans] = await Promise.all([
    listAllPatients(),
    listAllAppointments(),
    listTreatmentPlans(),
  ])
  await logExport()
  res.json({ patients, appointments, treatmentPlans } satisfies ClinicExport)
})

exportsRouter.post('/patients/:patientId/history', async (req, res) => {
  const id = parseId(req.params.patientId)
  const [patient, notes, records] =
    id === null
      ? []
      : await Promise.all([
          findPatient(id),
          listClinicalNotes(id),
          listToothRecords(id),
        ])
  if (!patient || !notes || !records) {
    res.status(404).json({ message: 'Paciente no encontrado' })
    return
  }
  await logExport(patient.id)
  res.json({ patient, notes, records } satisfies HistoryExport)
})
