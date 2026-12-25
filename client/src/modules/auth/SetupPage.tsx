import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import { documentTypes, setupSchema, type Setup } from '@dental-clinic/shared'
import { primaryButton } from '../../components/button-styles'
import { SelectField, TextField } from '../../components/fields'
import { showApiError } from '../../lib/form-errors'
import { documentLabels } from '../../lib/format-document'
import { useSetup } from './auth.queries'
import { AuthCard } from './AuthCard'

// The first time that the system is used.
export function SetupPage() {
  const { mutateAsync: setUp } = useSetup()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof setupSchema>, unknown, Setup>({
    resolver: zodResolver(setupSchema),
    defaultValues: { documentType: 'DNI' },
  })

  const onSubmit = handleSubmit(async (setup) => {
    try {
      await setUp(setup)
    } catch (error) {
      showApiError(error, setError)
    }
  })

  return (
    <AuthCard title="Crear el primer usuario">
      <form
        noValidate
        onSubmit={(event) => void onSubmit(event)}
        className="space-y-5"
      >
        <p className="text-muted">
          Es para un profesional del consultorio, que después crea los demás
          usuarios. Si ya está cargado en el sistema, se reconoce por el
          documento.
        </p>
        <TextField
          label="Nombre"
          required
          autoFocus
          error={errors.firstName?.message}
          {...register('firstName')}
        />
        <TextField
          label="Apellido"
          required
          error={errors.lastName?.message}
          {...register('lastName')}
        />
        <SelectField
          label="Tipo de documento"
          required
          error={errors.documentType?.message}
          {...register('documentType')}
        >
          {documentTypes.map((type) => (
            <option key={type} value={type}>
              {documentLabels[type]}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Número de documento"
          required
          error={errors.documentNumber?.message}
          {...register('documentNumber')}
        />
        <TextField
          label="Usuario"
          required
          autoComplete="username"
          autoCapitalize="none"
          hint="Con este nombre vas a ingresar. Por ejemplo: laura"
          error={errors.username?.message}
          {...register('username')}
        />
        <TextField
          label="Contraseña"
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
        <button
          type="submit"
          disabled={isSubmitting}
          className={`${primaryButton} w-full`}
        >
          {isSubmitting ? 'Creando…' : 'Crear usuario'}
        </button>
      </form>
    </AuthCard>
  )
}
