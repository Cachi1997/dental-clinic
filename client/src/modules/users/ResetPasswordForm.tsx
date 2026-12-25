import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { newPasswordSchema, type User } from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { TextField } from '../../components/fields'
import { showApiError } from '../../lib/form-errors'
import { useResetPassword } from './users.queries'

// For a user who forgot their password.
export function ResetPasswordForm({ user }: { user: User }) {
  const { mutateAsync: resetPassword, isSuccess } = useResetPassword(user.id)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<{ password: string }>({
    resolver: zodResolver(newPasswordSchema),
  })

  const onSubmit = handleSubmit(async ({ password }) => {
    try {
      await resetPassword(password)
      reset()
    } catch (error) {
      showApiError(error, setError)
    }
  })

  return (
    <form
      noValidate
      aria-label={`Contraseña nueva para ${user.username}`}
      onSubmit={(event) => void onSubmit(event)}
      className="mt-6 max-w-sm space-y-3 border-t border-line pt-5"
    >
      <TextField
        label="Contraseña nueva"
        type="password"
        required
        autoComplete="new-password"
        hint="Si se la olvidó. Se cierra su sesión donde la tenga abierta."
        error={errors.password?.message ?? errors.root?.message}
        {...register('password')}
      />
      <button type="submit" disabled={isSubmitting} className={secondaryButton}>
        Cambiar su contraseña
      </button>
      <p role="status">{isSuccess && 'Listo, ya puede ingresar con esa.'}</p>
    </form>
  )
}
