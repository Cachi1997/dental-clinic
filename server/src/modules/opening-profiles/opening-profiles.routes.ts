import { Router, type Response } from 'express'
import { draftOpeningProfileSchema } from '@dental-clinic/shared'
import { parseBody, parseId } from '../../lib/validation'
import {
  createOpeningProfile,
  listOpeningProfiles,
  makeDefaultOpeningProfile,
  updateOpeningProfile,
  type OpeningProfileFailure,
} from './opening-profiles.service'

export const openingProfilesRouter = Router()

const NOT_FOUND = { message: 'Perfil de horarios no encontrado' }

const sendFailure = (res: Response, reason: OpeningProfileFailure) => {
  switch (reason) {
    case 'not_found':
      res.status(404).json(NOT_FOUND)
      return
    // These two say which field is wrong, because both can happen in the form.
    case 'name_taken':
      res
        .status(409)
        .json({ errors: { name: 'Ya existe un perfil con ese nombre' } })
      return
    case 'dates_taken':
      res.status(409).json({
        errors: {
          startsOn: 'Esas fechas se superponen con las de otro perfil',
        },
      })
      return
    case 'default_with_dates':
      res
        .status(409)
        .json({ message: 'El perfil por defecto no puede tener fechas' })
      return
  }
}

openingProfilesRouter.get('/', async (_req, res) => {
  res.json(await listOpeningProfiles())
})

openingProfilesRouter.post('/', async (req, res) => {
  const { data, errors } = parseBody(draftOpeningProfileSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await createOpeningProfile(data)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.status(201).json(result.profile)
})

openingProfilesRouter.put('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const { data, errors } = parseBody(draftOpeningProfileSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await updateOpeningProfile(id, data)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.json(result.profile)
})

openingProfilesRouter.put('/:id/default', async (req, res) => {
  const id = parseId(req.params.id)
  if (id === null) {
    res.status(404).json(NOT_FOUND)
    return
  }

  const result = await makeDefaultOpeningProfile(id)
  if (!result.ok) {
    sendFailure(res, result.reason)
    return
  }
  res.json(result.profile)
})
