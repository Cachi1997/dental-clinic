import { Router, type Response } from 'express'
import { draftPaymentSchema } from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import {
  createPayment,
  voidPayment,
  type PaymentFailure,
} from './payments.service'

type PlanParams = { treatmentPlanId: string }

// mergeParams gives access to :treatmentPlanId, which is in the path where
// app.ts mounts this router.
export const paymentsRouter = Router({ mergeParams: true })

const sendFailure = (res: Response, reason: PaymentFailure) => {
  switch (reason) {
    case 'not_found':
      res.status(404).json({ message: 'Presupuesto no encontrado' })
      return
    case 'payment_not_found':
      res.status(404).json({ message: 'Pago no encontrado' })
      return
    case 'not_approved':
      res.status(409).json({
        message: 'Solo se pueden cobrar los presupuestos aprobados',
      })
      return
    case 'over_balance':
      res.status(400).json({
        errors: { amount: 'El monto es mayor que lo que falta pagar' },
      })
      return
  }
}

paymentsRouter.post<'/', PlanParams>('/', async (req, res) => {
  const treatmentPlanId = parseId(req.params.treatmentPlanId)
  if (treatmentPlanId === null) {
    sendFailure(res, 'not_found')
    return
  }

  const { data, errors } = parseBody(draftPaymentSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await createPayment(treatmentPlanId, data)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.status(201).json(result.treatmentPlan)
})

paymentsRouter.put<'/:id/void', PlanParams & { id: string }>(
  '/:id/void',
  async (req, res) => {
    const treatmentPlanId = parseId(req.params.treatmentPlanId)
    const id = parseId(req.params.id)
    if (treatmentPlanId === null || id === null) {
      sendFailure(
        res,
        treatmentPlanId === null ? 'not_found' : 'payment_not_found',
      )
      return
    }

    const result = await voidPayment(treatmentPlanId, id)
    if (!result.ok) {
      sendFailure(res, result.reason)
      return
    }
    res.json(result.treatmentPlan)
  },
)
