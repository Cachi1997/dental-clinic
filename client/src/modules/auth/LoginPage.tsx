import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { loginSchema, type Login } from '@dental-clinic/shared'
import { primaryButton } from '../../components/button-styles'
import { TextField } from '../../components/fields'
import { showApiError } from '../../lib/form-errors'
import { useLogin } from './auth.queries'
import { AuthCard } from './AuthCard'

export function LoginPage() {
  const { mutateAsync: login } = useLogin()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Login>({ resolver: zodResolver(loginSchema) })

  const onSubmit = handleSubmit(async (credentials) => {
    try {
      await login(credentials)
    } catch (error) {
      showApiError(error, setError)
    }
  })

  return (
    <AuthCard title="Ingresar">
      <form
        noValidate
        onSubmit={(event) => void onSubmit(event)}
        className="space-y-5"
      >
        <TextField
          label="Usuario"
          required
          autoFocus
          autoComplete="username"
          autoCapitalize="none"
          error={errors.username?.message}
          {...register('username')}
        />
        <TextField
          label="Contraseña"
          type="password"
          required
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        {errors.root && (
          <p role="alert" className="text-danger">
            {errors.root.message}
          </p>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className={`${primaryButton} w-full`}
        >
          {isSubmitting ? 'Ingresando…' : 'Ingresar'}
        </button>
        <p className="text-sm text-muted">
          ¿Olvidaste tu contraseña? Pedile a un profesional del consultorio que
          te ponga una nueva.
        </p>
      </form>
    </AuthCard>
  )
}
