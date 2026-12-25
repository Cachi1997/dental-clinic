import { Router, type Response } from 'express'
import { draftInsurerPaymentSchema } from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import {
  createInsurerPayment,
  listInsurerClaims,
  listInsurerPayments,
  voidInsurerPayment,
  type InsurerPaymentFailure,
} from './insurer-payments.service'

type InsurerParams = { insurerId: string }

// app.ts mounts both under :insurerId.
export const insurerClaimsRouter = Router({ mergeParams: true })
export const insurerPaymentsRouter = Router({ mergeParams: true })

const sendFailure = (res: Response, failure: InsurerPaymentFailure) => {
  switch (failure.reason) {
    case 'insurer_not_found':
      res.status(404).json({ message: 'Obra social no encontrada' })
      return
    case 'payment_not_found':
      res.status(404).json({ message: 'Pago no encontrado' })
      return
    case 'has_later_payments':
      res.status(409).json({
        message:
          'Hay un pago posterior por los mismos trabajos. Anulá primero ese',
      })
      return
    case 'item_not_available':
      res.status(409).json({
        message:
          'Uno de los trabajos ya no está pendiente. Revisá la lista actualizada',
      })
      return
    case 'before_performed':
      res.status(400).json({
        errors: { paidOn: 'Uno de los trabajos se hizo después de esa fecha' },
      })
      return
    case 'over_balance':
      res.status(400).json({
        errors: {
          [`items.${failure.index}.amount`]: 'Es más de lo que falta pagar',
        },
      })
      return
  }
}

insurerClaimsRouter.get<'/', InsurerParams>('/', async (req, res) => {
  const insurerId = parseId(req.params.insurerId)
  const claims = insurerId === null ? null : await listInsurerClaims(insurerId)
  if (!claims) {
    sendFailure(res, { reason: 'insurer_not_found' })
    return
  }
  res.json(claims)
})

insurerPaymentsRouter.get<'/', InsurerParams>('/', async (req, res) => {
  const insurerId = parseId(req.params.insurerId)
  const payments =
    insurerId === null ? null : await listInsurerPayments(insurerId)
  if (!payments) {
    sendFailure(res, { reason: 'insurer_not_found' })
    return
  }
  res.json(payments)
})

insurerPaymentsRouter.post<'/', InsurerParams>('/', async (req, res) => {
  const insurerId = parseId(req.params.insurerId)
  if (insurerId === null) {
    sendFailure(res, { reason: 'insurer_not_found' })
    return
  }

  const { data, errors } = parseBody(draftInsurerPaymentSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await createInsurerPayment(insurerId, data)
  if (!result.ok) {
    sendFailure(res, result)
    return
  }
  res.status(201).json(result.payment)
})

insurerPaymentsRouter.put<'/:id/void', InsurerParams & { id: string }>(
  '/:id/void',
  async (req, res) => {
    const insurerId = parseId(req.params.insurerId)
    const id = parseId(req.params.id)
    if (insurerId === null || id === null) {
      sendFailure(res, { reason: 'payment_not_found' })
      return
    }

    const result = await voidInsurerPayment(insurerId, id)
    if (!result.ok) {
      sendFailure(res, result)
      return
    }
    res.json(result.payment)
  },
)
