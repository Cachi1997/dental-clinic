import { z } from 'zod'
import { idSchema, optionalId, requiredText } from './common'
import { documentFields, hasValidDocument, invalidDocument } from './documents'

// Receptionists cannot see the clinical notes or manage the users.
export const roles = ['PRACTITIONER', 'RECEPTIONIST'] as const

export type Role = (typeof roles)[number]

const INVALID_USERNAME =
  'Usá entre 3 y 30 letras sin acento, números, puntos o guiones'

// Always in lowercase, so 'Laura' and 'laura' are the same user.
const usernameSchema = z
  .string(INVALID_USERNAME)
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,30}$/, INVALID_USERNAME)

const MIN_PASSWORD = 8
// bcrypt ignores what goes after 72 bytes, and some characters take several.
const MAX_PASSWORD_BYTES = 72

const passwordSchema = z
  .string('Elegí una contraseña')
  .min(
    MIN_PASSWORD,
    `La contraseña tiene que tener al menos ${MIN_PASSWORD} caracteres`,
  )
  .refine(
    (password) =>
      new TextEncoder().encode(password).length <= MAX_PASSWORD_BYTES,
    'La contraseña es demasiado larga',
  )

const userFields = z.object({
  username: usernameSchema,
  role: z.enum(roles, 'Elegí el tipo de usuario'),
  // Only for practitioners, whose name comes from there.
  practitionerId: optionalId,
  firstName: z.string().trim().default(''),
  lastName: z.string().trim().default(''),
  isActive: z.boolean('Indicá si el usuario está activo'),
})

const checkRole = (
  user: Pick<
    z.infer<typeof userFields>,
    'role' | 'practitionerId' | 'firstName' | 'lastName'
  >,
  context: z.RefinementCtx,
) => {
  const require = (field: keyof typeof user, message: string) => {
    if (!user[field]) {
      context.addIssue({ code: 'custom', path: [field], message })
    }
  }
  if (user.role === 'PRACTITIONER') {
    require('practitionerId', 'Elegí qué profesional es')
  } else {
    require('firstName', 'El nombre es obligatorio')
    require('lastName', 'El apellido es obligatorio')
  }
}

export const draftUserSchema = userFields.superRefine(checkRole)

export const newUserSchema = userFields
  .extend({ password: passwordSchema })
  .superRefine(checkRole)

export const newPasswordSchema = z.object({ password: passwordSchema })

// The password is never here, not even its hash.
export const userSchema = userFields.extend({ id: idSchema })

export const loginSchema = z.object({
  username: requiredText('Ingresá tu usuario').toLowerCase(),
  password: z.string('Ingresá tu contraseña').min(1, 'Ingresá tu contraseña'),
})

// The first user is a practitioner, because they manage the rest.
export const setupSchema = z
  .object({
    firstName: requiredText('El nombre es obligatorio'),
    lastName: requiredText('El apellido es obligatorio'),
    ...documentFields,
    username: usernameSchema,
    password: passwordSchema,
  })
  .refine(hasValidDocument, invalidDocument)

export const changePasswordSchema = z.object({
  currentPassword: z
    .string('Ingresá tu contraseña actual')
    .min(1, 'Ingresá tu contraseña actual'),
  password: passwordSchema,
})

export const sessionSchema = z.object({
  user: userSchema.nullable(),
  // There are no users yet, so the first one has to be created.
  needsSetup: z.boolean(),
})

export type User = z.infer<typeof userSchema>
export type DraftUser = z.infer<typeof draftUserSchema>
export type NewUser = z.infer<typeof newUserSchema>
export type Login = z.infer<typeof loginSchema>
export type Setup = z.infer<typeof setupSchema>
export type ChangePassword = z.infer<typeof changePasswordSchema>
export type Session = z.infer<typeof sessionSchema>
