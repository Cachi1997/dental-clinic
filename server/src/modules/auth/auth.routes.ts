import { Router, type CookieOptions, type Response } from 'express'
import {
  changePasswordSchema,
  loginSchema,
  setupSchema,
  type Session,
  type User,
} from '@dental-clinic/shared'
import { parseBody } from '../../lib/validation'
import {
  currentUser,
  readToken,
  requireUser,
  SESSION_COOKIE,
} from './auth.middleware'
import { changePassword, login, needsSetup, setUp } from './auth.service'
import { deleteSession, findSessionUser, SESSION_MS } from './sessions'

export const authRouter = Router()

const cookieOptions: CookieOptions = {
  // The code of the page cannot read it, so a script injected there cannot
  // steal the session.
  httpOnly: true,
  // Other sites cannot make changes with the session of the user.
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
}

const TOO_MANY_ATTEMPTS = {
  message: 'Demasiados intentos. Esperá un minuto y probá de nuevo',
}

const sendSession = (res: Response, user: User, token: string) => {
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_MS })
  res.json({ user, needsSetup: false } satisfies Session)
}

// Who is using the page. Nobody is not an error.
authRouter.get('/session', async (req, res) => {
  const token = readToken(req)
  const user = token === null ? null : await findSessionUser(token)
  const session: Session = {
    user,
    needsSetup: user === null && (await needsSetup()),
  }
  res.json(session)
})

authRouter.post('/setup', async (req, res) => {
  const { data, errors } = parseBody(setupSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await setUp(data)
  if (!result) {
    res.status(409).json({ message: 'El primer usuario ya está creado' })
    return
  }
  sendSession(res, result.user, result.token)
})

authRouter.post('/login', async (req, res) => {
  const { data, errors } = parseBody(loginSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await login(data)
  if (!result.ok) {
    if (result.reason === 'too_many_attempts') {
      res.status(429).json(TOO_MANY_ATTEMPTS)
      return
    }
    // It does not say which of the two is wrong.
    res.status(401).json({ message: 'El usuario o la contraseña no coinciden' })
    return
  }
  sendSession(res, result.user, result.token)
})

authRouter.post('/logout', async (req, res) => {
  const token = readToken(req)
  if (token !== null) await deleteSession(token)
  res.clearCookie(SESSION_COOKIE, cookieOptions)
  res.json({ user: null, needsSetup: false } satisfies Session)
})

authRouter.put('/password', requireUser, async (req, res) => {
  const { data, errors } = parseBody(changePasswordSchema, req.body)
  if (!data) {
    res.status(400).json({ errors })
    return
  }

  const result = await changePassword(currentUser(res), data)
  if (!result.ok) {
    if (result.reason === 'too_many_attempts') {
      res.status(429).json(TOO_MANY_ATTEMPTS)
      return
    }
    res.status(400).json({
      errors: { currentPassword: 'La contraseña actual no es esa' },
    })
    return
  }
  sendSession(res, result.user, result.token)
})
