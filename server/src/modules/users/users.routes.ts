import { Router, type Response } from 'express'
import {
  draftUserSchema,
  newPasswordSchema,
  newUserSchema,
} from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import { currentUser } from '../auth/auth.middleware'
import {
  createUser,
  listUsers,
  resetPassword,
  updateUser,
  type UserFailure,
} from './users.service'

export const usersRouter = Router()

const NOT_FOUND = { message: 'Usuario no encontrado' }

const sendFailure = (res: Response, reason: UserFailure) => {
  switch (reason) {
    case 'not_found':
      res.status(404).json(NOT_FOUND)
      return
    case 'username_taken':
      res.status(409).json({ message: 'Ya existe un usuario con ese nombre' })
      return
    case 'practitioner_taken':
      res.status(400).json({
        errors: { practitionerId: 'Ese profesional ya tiene un usuario' },
      })
      return
    case 'practitioner_not_found':
      res.status(400).json({
        errors: { practitionerId: 'El profesional elegido no existe' },
      })
      return
    case 'own_access':
      res.status(400).json({
        errors: { isActive: 'No podés quitarte tu propio acceso' },
      })
      return
  }
}

usersRouter.get('/', async (_req, res) => {
  res.json(await listUsers())
})

usersRouter.post('/', async (req, res) => {
  const { data, errors } = parseBody(newUserSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await createUser(data)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.status(201).json(result.user)
})

usersRouter.put('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const { data, errors } = parseBody(draftUserSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await updateUser(id, data, currentUser(res).id)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.json(result.user)
})

usersRouter.put('/:id/password', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const { data, errors } = parseBody(newPasswordSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  if (!(await resetPassword(id, data.password))) {
    res.status(404).json(NOT_FOUND)
    return
  }
  res.status(204).end()
})
