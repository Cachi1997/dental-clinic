import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import {
  changePasswordSchema,
  type ChangePassword,
} from '@dental-clinic/shared'
import { primaryButton } from '../../components/button-styles'
import { TextField } from '../../components/fields'
import { PageHeader } from '../../components/PageHeader'
import { showApiError } from '../../lib/form-errors'
import { useChangePassword } from './auth.queries'

export function ChangePasswordPage() {
  const { mutateAsync: changePassword, isSuccess } = useChangePassword()
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePassword>({ resolver: zodResolver(changePasswordSchema) })

  const onSubmit = handleSubmit(async (passwords) => {
    try {
      await changePassword(passwords)
      reset()
    } catch (error) {
      showApiError(error, setError)
    }
  })

  return (
    <>
      <PageHeader title="Cambiar contraseña" />
      <form
        noValidate
        onSubmit={(event) => void onSubmit(event)}
        className="max-w-md space-y-5"
      >
        <TextField
          label="Contraseña actual"
          type="password"
          required
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <TextField
          label="Contraseña nueva"
          type="password"
          required
          autoComplete="new-password"
          hint="8 caracteres o más"
          error={errors.password?.message}
          {...register('password')}
        />
        {errors.root && (
          <p role="alert" className="text-danger">
            {errors.root.message}
          </p>
        )}
        <button type="submit" disabled={isSubmitting} className={primaryButton}>
          {isSubmitting ? 'Guardando…' : 'Cambiar contraseña'}
        </button>
        {/* Always there, so screen readers announce the text when it
            appears. */}
        <p role="status">
          {isSuccess &&
            'Listo. Si tenías la sesión abierta en otra computadora, se cerró.'}
        </p>
      </form>
    </>
  )
}
