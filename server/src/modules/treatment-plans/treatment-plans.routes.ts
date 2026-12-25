import { Router, type Response } from 'express'
import {
  draftTreatmentPlanSchema,
  singleVisitSchema,
  treatmentPlanAnswerSchema,
  treatmentPlanRevisionSchema,
} from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import {
  answerTreatmentPlan,
  chargeSingleVisit,
  createTreatmentPlan,
  findTreatmentPlan,
  listTreatmentPlans,
  reviseTreatmentPlan,
  voidTreatmentPlan,
  type TreatmentPlanFailure,
} from './treatment-plans.service'

export const treatmentPlansRouter = Router()

const NOT_FOUND = { message: 'Presupuesto no encontrado' }

// The field that has the procedures is not the same in every request.
const sendFailure = (
  res: Response,
  reason: TreatmentPlanFailure,
  procedureField = 'procedures',
) => {
  switch (reason) {
    case 'not_found':
      res.status(404).json(NOT_FOUND)
      return
    case 'already_answered':
      res.status(409).json({
        message: 'El presupuesto ya cambió de estado. Actualizá la página',
      })
      return
    case 'not_pending':
      res.status(409).json({
        message: 'Solo se puede corregir un presupuesto pendiente',
      })
      return
    case 'has_payments':
      res.status(409).json({
        message: 'El presupuesto tiene pagos. Anulalos antes de cambiarlo',
      })
      return
    case 'has_performed':
      res.status(409).json({
        message: 'El presupuesto ya tiene prestaciones realizadas',
      })
      return
    case 'has_notes':
      res.status(409).json({
        message: 'No se puede anular: sus prestaciones ya se realizaron',
      })
      return
    case 'has_insurer_payments':
      res.status(409).json({
        message:
          'La obra social ya respondió por este trabajo. Anulá primero ese pago',
      })
      return
    case 'item_in_use':
      res.status(409).json({
        message:
          'No se puede sacar una prestación que ya figura en la historia clínica o en un pago de la obra social',
      })
      return
    case 'not_completed':
      res.status(409).json({
        message: 'Solo se puede anular un presupuesto finalizado',
      })
      return
    case 'amount_changed':
      res.status(409).json({
        message: 'El precio o la cobertura cambió. Revisá el monto',
      })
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
    case 'procedure_not_found':
      res.status(400).json({
        errors: { [procedureField]: 'Elegiste una prestación que no existe' },
      })
      return
    case 'procedure_inactive':
      res.status(400).json({
        errors: {
          [procedureField]: 'Elegiste una prestación que no está activa',
        },
      })
      return
  }
}

// GET /api/treatment-plans?patientId=1 returns only the ones of that patient.
treatmentPlansRouter.get('/', async (req, res) => {
  const { patientId } = req.query
  if (patientId === undefined) {
    res.json(await listTreatmentPlans())
    return
  }

  const id = typeof patientId === 'string' ? parseId(patientId) : null
  if (id === null) {
    res.status(400).json({ errors: { patientId: 'Elegí un paciente' } })
    return
  }
  res.json(await listTreatmentPlans(id))
})

treatmentPlansRouter.get('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  const treatmentPlan = id === null ? null : await findTreatmentPlan(id)
  if (!treatmentPlan) {
    res.status(404).json(NOT_FOUND)
    return
  }
  res.json(treatmentPlan)
})

treatmentPlansRouter.post('/', async (req, res) => {
  const { data, errors } = parseBody(draftTreatmentPlanSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await createTreatmentPlan(data)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.status(201).json(result.treatmentPlan)
})

treatmentPlansRouter.post('/single-visits', async (req, res) => {
  const { data, errors } = parseBody(singleVisitSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await chargeSingleVisit(data)
  if (!result.ok) {
    sendFailure(res, result.reason, 'procedureId')
    return
  }
  res.status(201).json(result.treatmentPlan)
})

treatmentPlansRouter.put('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const { data, errors } = parseBody(treatmentPlanRevisionSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await reviseTreatmentPlan(id, data)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.json(result.treatmentPlan)
})

treatmentPlansRouter.put('/:id/void', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const result = await voidTreatmentPlan(id)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.json(result.treatmentPlan)
})

treatmentPlansRouter.put('/:id/status', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const { data, errors } = parseBody(treatmentPlanAnswerSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await answerTreatmentPlan(id, data.status)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.json(result.treatmentPlan)
})
