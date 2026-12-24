import { Router, type Response } from 'express'
import {
  dayRangeSchema,
  appointmentStatusSchema,
  draftAppointmentSchema,
} from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import {
  createAppointment,
  findAppointment,
  listAppointments,
  updateAppointment,
  updateAppointmentStatus,
  type AppointmentFailure,
} from './appointments.service'

export const appointmentsRouter = Router()

const NOT_FOUND = { message: 'Turno no encontrado' }

// Problems with a person or the chair are reported on their field, so the form
// can show them under its selector.
const sendFailure = (res: Response, reason: AppointmentFailure) => {
  switch (reason) {
    case 'not_found':
      res.status(404).json(NOT_FOUND)
      return
    case 'chair_busy':
      res
        .status(409)
        .json({ message: 'El sillón ya tiene un turno en ese horario' })
      return
    case 'practitioner_busy':
      res
        .status(409)
        .json({ message: 'El profesional ya tiene un turno en ese horario' })
      return
    case 'clinic_blocked':
      res
        .status(409)
        .json({ message: 'El consultorio tiene bloqueado ese horario' })
      return
    case 'practitioner_blocked':
      res
        .status(409)
        .json({ message: 'El profesional tiene bloqueado ese horario' })
      return
    case 'patient_not_found':
      res
        .status(400)
        .json({ errors: { patientId: 'El paciente elegido no existe' } })
      return
    case 'practitioner_not_found':
      res.status(400).json({
        errors: { practitionerId: 'El profesional elegido no existe' },
      })
      return
    case 'practitioner_inactive':
      res.status(400).json({
        errors: { practitionerId: 'El profesional elegido no está activo' },
      })
      return
    case 'chair_not_found':
      res
        .status(400)
        .json({ errors: { chairId: 'El sillón elegido no existe' } })
      return
    case 'procedure_not_found':
      res.status(400).json({
        errors: { procedures: 'Una de las prestaciones elegidas no existe' },
      })
      return
    case 'procedure_inactive':
      res.status(400).json({
        errors: {
          procedures: 'Una de las prestaciones elegidas no está activa',
        },
      })
      return
  }
}

// GET /api/appointments?from=2026-12-21&to=2026-12-26 returns the appointments
// that start on those days, both included. Without `to`, it also returns all the
// later ones.
appointmentsRouter.get('/', async (req, res) => {
  const { data, errors } = parseBody(dayRangeSchema, req.query)
  if (!data) {
    res.status(400).json({ errors })
    return
  }
  res.json(await listAppointments(data))
})

appointmentsRouter.get('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  const appointment = id === null ? null : await findAppointment(id)
  if (!appointment) {
    res.status(404).json(NOT_FOUND)
    return
  }
  res.json(appointment)
})

appointmentsRouter.post('/', async (req, res) => {
  const { data, errors } = parseBody(draftAppointmentSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await createAppointment(data)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.status(201).json(result.appointment)
})

appointmentsRouter.put('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const { data, errors } = parseBody(draftAppointmentSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await updateAppointment(id, data)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.json(result.appointment)
})

appointmentsRouter.put('/:id/status', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const { data, errors } = parseBody(appointmentStatusSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await updateAppointmentStatus(id, data.status)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.json(result.appointment)
})
