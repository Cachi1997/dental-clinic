import type { Request, RequestHandler, Response } from 'express'
import type { User } from '@dental-clinic/shared'
import { runAsUser } from '../../lib/current-user'
import { findSessionUser } from './sessions'

export const SESSION_COOKIE = 'session'

export const readToken = (req: Request) =>
  new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`).exec(
    req.headers.cookie ?? '',
  )?.[1] ?? null

// Answers 401 without a session, and otherwise leaves the user in the response.
export const requireUser: RequestHandler = async (req, res, next) => {
  const token = readToken(req)
  const user = token === null ? null : await findSessionUser(token)
  if (!user) {
    res.status(401).json({ message: 'Ingresá con tu usuario para continuar' })
    return
  }
  res.locals.user = user
  runAsUser(user.id, next)
}

// Who is making the request. Only for routes that go after requireUser.
export const currentUser = (res: Response) => res.locals.user as User

// The name of a user or of a menu is not enough to protect something: the API
// checks the role too.
export const requirePractitioner: RequestHandler = (_req, res, next) => {
  if (currentUser(res).role !== 'PRACTITIONER') {
    res.status(403).json({ message: 'No tenés permiso para ver esto' })
    return
  }
  next()
}
