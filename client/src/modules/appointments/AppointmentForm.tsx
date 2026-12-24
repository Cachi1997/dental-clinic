import { zodResolver } from '@hookform/resolvers/zod'
import {
  useController,
  useForm,
  useWatch,
  type Control,
  type DefaultValues,
} from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import {
  APPOINTMENT_STEP_MINUTES,
  clinicMoment,
  dateSchema,
  toMinutes,
  draftAppointmentSchema,
  type Appointment,
  type Chair,
  type DraftAppointment,
  type OpeningProfile,
  type Practitioner,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { SelectField, TextField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { TimeField } from '../../components/TimeField'
import { showApiError } from '../../lib/form-errors'
import { closedNotices } from '../opening-profiles/closed-notices'
import { formatDuration } from './appointments.format'
import { PatientPicker } from './PatientPicker'

// From 15 minutes to 4 hours.
const durations = Array.from(
  { length: 16 },
  (_, index) => (index + 1) * APPOINTMENT_STEP_MINUTES,
)

const { patientId, practitionerId, chairId } = draftAppointmentSchema.shape

// The form asks for a day, a time and a duration, as the reception thinks of an
// appointment. The API receives when it starts and when it ends.
const formSchema = z
  .object({
    patientId,
    practitionerId,
    chairId,
    date: z.iso.date('Elegí la fecha'),
    time: z.iso
      .time({ precision: -1, error: 'Indicá la hora' })
      .refine(
        (time) => Number(time.slice(-2)) % APPOINTMENT_STEP_MINUTES === 0,
        'Los minutos tienen que ser 00, 15, 30 o 45',
      ),
    duration: z.int('Elegí la duración').positive('Elegí la duración'),
  })
  .transform(({ date, time, duration, ...ids }): DraftAppointment => {
    const startsAt = clinicMoment(date, time)
    const endsAt = new Date(startsAt.getTime() + duration * 60_000)
    return {
      ...ids,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
    }
  })

type FormValues = z.input<typeof formSchema>

type AppointmentFormProps = {
  practitioners: Practitioner[]
  chairs: Chair[]
  openingProfiles: OpeningProfile[]
  // The current patient, when the appointment already exists.
  patient?: Appointment['patient']
  defaultValues: DefaultValues<FormValues>
  onSave: (draft: DraftAppointment) => Promise<void>
  cancelTo: string
}

export function AppointmentForm({
  practitioners,
  chairs,
  openingProfiles,
  patient,
  defaultValues,
  onSave,
  cancelTo,
}: AppointmentFormProps) {
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, DraftAppointment>({
    resolver: zodResolver(formSchema),
    defaultValues,
  })
  const {
    field: { ref: patientRef, onChange: onPatientChange },
  } = useController({ control, name: 'patientId' })

  // An appointment can already take longer than the usual options.
  const current = defaultValues.duration
  const options =
    current && !durations.includes(current)
      ? [...durations, current]
      : durations

  const onSubmit = handleSubmit(async (draft) => {
    try {
      await onSave(draft)
    } catch (error) {
      // A 409 means that the chair or the practitioner is busy at that time.
      showApiError(error, setError, 'time')
    }
  })

  return (
    <form
      noValidate
      onSubmit={(event) => void onSubmit(event)}
      className="max-w-2xl space-y-5"
    >
      <PatientPicker
        ref={patientRef}
        defaultPatient={patient}
        onChange={onPatientChange}
        error={errors.patientId?.message}
      />
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <SelectField
          label="Profesional"
          required
          error={errors.practitionerId?.message}
          {...register('practitionerId', { valueAsNumber: true })}
        >
          <option value="">Elegí un profesional</option>
          {practitioners.map(({ id, firstName, lastName }) => (
            <option key={id} value={id}>
              {lastName}, {firstName}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Sillón"
          required
          error={errors.chairId?.message}
          {...register('chairId', { valueAsNumber: true })}
        >
          <option value="">Elegí un sillón</option>
          {chairs.map(({ id, number, location }) => (
            <option key={id} value={id}>
              {location ? `${number} (${location})` : number}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="grid items-start gap-5 sm:grid-cols-3">
        <TextField
          label="Fecha"
          type="date"
          required
          error={errors.date?.message}
          {...register('date')}
        />
        <TimeField
          label="Hora"
          required
          error={errors.time?.message}
          {...register('time')}
        />
        <SelectField
          label="Duración"
          required
          error={errors.duration?.message}
          {...register('duration', { valueAsNumber: true })}
        >
          {options.map((minutes) => (
            <option key={minutes} value={minutes}>
              {formatDuration(minutes)}
            </option>
          ))}
        </SelectField>
      </div>
      <ClosedNotice
        control={control}
        openingProfiles={openingProfiles}
        practitioners={practitioners}
      />
      <FormActions
        error={errors.root?.message}
        isSubmitting={isSubmitting}
        cancel={
          <Link to={cancelTo} className={secondaryButton}>
            Cancelar
          </Link>
        }
      />
    </form>
  )
}

type ClosedNoticeProps = {
  control: Control<FormValues, unknown, DraftAppointment>
  openingProfiles: OpeningProfile[]
  practitioners: Practitioner[]
}

// Only a warning: an emergency can be booked outside the opening hours.
function ClosedNotice({
  control,
  openingProfiles,
  practitioners,
}: ClosedNoticeProps) {
  const [date, time, duration, id] = useWatch({
    control,
    name: ['date', 'time', 'duration', 'practitionerId'],
  })

  const getNotices = () => {
    if (!dateSchema.safeParse(date).success || !time) return []
    const start = toMinutes(time)
    return closedNotices(openingProfiles, {
      date,
      range: { start, end: start + duration },
      practitioner: practitioners.find((item) => item.id === id),
    })
  }
  const notices = getNotices()

  // The element is always there, so screen readers announce the text when it
  // appears.
  return (
    <div role="status">
      {notices.length > 0 && (
        <p className="rounded-md bg-warning-soft px-4 py-3 text-warning">
          El turno queda fuera de horario. {notices.join(' ')} Podés guardarlo
          igual.
        </p>
      )}
    </div>
  )
}
