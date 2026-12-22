import type { ReactNode } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import {
  documentTypes,
  draftPatientSchema,
  type DraftPatient,
  type Patient,
} from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { SelectField, TextAreaField, TextField } from '../../components/fields'
import { showApiError } from '../../lib/form-errors'
import { documentLabels } from './patients.format'
import { PlanFields, type PatientFormValues } from './PlanFields'

const emptyPatient: DraftPatient = {
  firstName: '',
  lastName: '',
  documentType: 'DNI',
  documentNumber: '',
  birthDate: null,
  phone: '',
  email: null,
  address: null,
  insurancePlanId: null,
  memberNumber: null,
  guardian: null,
  alert: null,
}

type PatientFormProps = {
  // The patient to edit. Without it, the form starts empty.
  patient?: Patient
  onSave: (draft: DraftPatient) => Promise<void>
  cancelTo: string
}

export function PatientForm({ patient, onSave, cancelTo }: PatientFormProps) {
  const form = useForm<PatientFormValues, unknown, DraftPatient>({
    resolver: zodResolver(draftPatientSchema),
    defaultValues: patient ?? emptyPatient,
  })
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form

  const onSubmit = handleSubmit(async (draft) => {
    try {
      await onSave(draft)
    } catch (error) {
      showApiError(error, setError, 'documentNumber')
    }
  })

  return (
    <form
      noValidate
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-2xl space-y-8"
    >
      <Section title="Datos personales">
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
          label="Fecha de nacimiento"
          type="date"
          error={errors.birthDate?.message}
          // An empty date input gives '', which is not a valid date.
          {...register('birthDate', {
            setValueAs: (value: string | null) => value || null,
          })}
        />
        <TextField
          label="Responsable"
          hint="Si es menor de edad: quién firma y paga."
          error={errors.guardian?.message}
          {...register('guardian')}
        />
      </Section>

      <Section title="Contacto">
        <TextField
          label="Teléfono"
          type="tel"
          required
          hint="Celular: 11 5555-6666. Fijo: 011 4444-5555."
          error={errors.phone?.message}
          {...register('phone')}
        />
        <TextField
          label="Email"
          type="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Dirección"
          error={errors.address?.message}
          {...register('address')}
        />
      </Section>

      <Section title="Obra social">
        <PlanFields
          form={form}
          initialInsurerId={patient?.insurancePlan?.insurer.id ?? null}
        />
      </Section>

      <TextAreaField
        label="Alerta"
        hint="Se muestra destacada al abrir la ficha. Por ejemplo: alérgico a la penicilina."
        error={errors.alert?.message}
        {...register('alert')}
      />

      {errors.root && (
        <p role="alert" className="text-danger">
          {errors.root.message}
        </p>
      )}

      <div className="flex gap-3">
        <button type="submit" disabled={isSubmitting} className={primaryButton}>
          {isSubmitting ? 'Guardando…' : 'Guardar'}
        </button>
        <Link to={cancelTo} className={secondaryButton}>
          Cancelar
        </Link>
      </div>
    </form>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-3 text-lg font-semibold">{title}</legend>
      <div className="grid items-start gap-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}
