import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import type { z } from 'zod'
import {
  draftUserSchema,
  newUserSchema,
  roles,
  type DraftUser,
  type Practitioner,
  type User,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { CheckboxField, SelectField, TextField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { showApiError } from '../../lib/form-errors'
import { roleLabels } from './users.format'
import { useSaveUser } from './users.queries'

// Only a new user has a password here.
type FormInput = z.input<typeof draftUserSchema> & { password?: string }
type FormOutput = DraftUser & { password?: string }

type UserFormProps = {
  // Missing when the user is new.
  user?: User
  practitioners: Practitioner[]
  onClose: () => void
}

export function UserForm({ user, practitioners, onClose }: UserFormProps) {
  const { mutateAsync: saveUser } = useSaveUser(user?.id)
  const schema: z.ZodType<FormOutput, FormInput> = user
    ? draftUserSchema
    : newUserSchema
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: user ?? { role: 'RECEPTIONIST', isActive: true },
  })
  const role = useWatch({ control, name: 'role' })

  const onSubmit = handleSubmit(async (draft) => {
    try {
      await saveUser(draft)
      onClose()
    } catch (error) {
      showApiError(error, setError, 'username')
    }
  })

  return (
    <form
      noValidate
      aria-label={user ? `Editar a ${user.username}` : 'Nuevo usuario'}
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-2xl space-y-5"
    >
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <SelectField
          label="Tipo"
          required
          autoFocus
          hint={
            role === 'PRACTITIONER'
              ? 'Ve todo, incluidas las historias clínicas.'
              : 'No ve las historias clínicas ni los usuarios.'
          }
          error={errors.role?.message}
          {...register('role')}
        >
          {roles.map((option) => (
            <option key={option} value={option}>
              {roleLabels[option]}
            </option>
          ))}
        </SelectField>
        {role === 'PRACTITIONER' ? (
          <SelectField
            label="Profesional"
            required
            error={errors.practitionerId?.message}
            {...register('practitionerId', {
              setValueAs: (value: string | number | null) =>
                value ? Number(value) : null,
            })}
          >
            <option value="">Elegí un profesional</option>
            {practitioners.map(({ id, firstName, lastName }) => (
              <option key={id} value={id}>
                {lastName}, {firstName}
              </option>
            ))}
          </SelectField>
        ) : (
          <>
            <TextField
              label="Nombre"
              required
              error={errors.firstName?.message}
              {...register('firstName')}
            />
            <TextField
              label="Apellido"
              required
              error={errors.lastName?.message}
              {...register('lastName')}
            />
          </>
        )}
        <TextField
          label="Usuario"
          required
          autoCapitalize="none"
          hint="El nombre con el que ingresa. Por ejemplo: carla"
          error={errors.username?.message}
          {...register('username')}
        />
        {!user && (
          <TextField
            label="Contraseña"
            type="password"
            required
            autoComplete="new-password"
            hint="8 caracteres o más. Después la puede cambiar."
            error={errors.password?.message}
            {...register('password')}
          />
        )}
      </div>
      <CheckboxField
        label="Activo"
        hint="Un usuario inactivo no puede ingresar."
        error={errors.isActive?.message}
        {...register('isActive')}
      />
      <FormActions
        error={errors.root?.message}
        isSubmitting={isSubmitting}
        cancel={
          <button type="button" onClick={onClose} className={secondaryButton}>
            Cancelar
          </button>
        }
      />
    </form>
  )
}
