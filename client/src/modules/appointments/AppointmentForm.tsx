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
  type Procedure,
} from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { SelectField, TextField } from '../../components/fields'
import { FormActions } from '../../components/FormActions'
import { TimeField } from '../../components/TimeField'
import { showApiError } from '../../lib/form-errors'
import { closedNotices } from '../opening-profiles/closed-notices'
import { ProcedureRows } from '../procedures/ProcedureRows'
import { durationsWith, formatDuration } from './appointments.format'
import { PatientPicker } from './PatientPicker'
import { sumDurations } from './procedure-durations'

const { patientId, practitionerId, chairId, procedures } =
  draftAppointmentSchema.shape

// The form asks for a day, a time and a duration, as the reception thinks of an
// appointment. The API receives when it starts and when it ends.
const formSchema = z
  .object({
    patientId,
    practitionerId,
    chairId,
    procedures,
    date: z.iso.date('Elegí la fecha'),
    time: z.iso
      .time({ precision: -1, error: 'Indicá la hora' })
      .refine(
        (time) => Number(time.slice(-2)) % APPOINTMENT_STEP_MINUTES === 0,
        'Los minutos tienen que ser 00, 15, 30 o 45',
      ),
    duration: z.int('Elegí la duración').positive('Elegí la duración'),
  })
  .transform(({ date, time, duration, ...rest }): DraftAppointment => {
    const startsAt = clinicMoment(date, time)
    const endsAt = new Date(startsAt.getTime() + duration * 60_000)
    return {
      ...rest,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
    }
  })

type FormValues = z.input<typeof formSchema>

type AppointmentFormProps = {
  practitioners: Practitioner[]
  chairs: Chair[]
  procedures: Procedure[]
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
  procedures,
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
    setFocus,
    setValue,
    formState: { errors, dirtyFields, isSubmitting },
  } = useForm<FormValues, unknown, DraftAppointment>({
    resolver: zodResolver(formSchema),
    defaultValues,
  })
  const {
    field: { ref: patientRef, onChange: onPatientChange },
  } = useController({ control, name: 'patientId' })
  // React has to control this one: it can be set to a duration whose option
  // was not there before.
  const { field: durationField } = useController({ control, name: 'duration' })
  const {
    field: { ref: itemsRef, value: items, onChange: onItemsChange },
  } = useController({ control, name: 'procedures' })
  const suggested = sumDurations(items, procedures)

  // The duration follows the procedures until somebody chooses another one. An
  // appointment that already had a duration without procedures also keeps it.
  const isFollowing =
    suggested > 0
      ? durationField.value === suggested
      : !patient && !dirtyFields.duration
  const followProcedures = (next: DraftAppointment['procedures']) => {
    const total = sumDurations(next, procedures)
    if (isFollowing && total > 0) setValue('duration', total)
  }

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
      <ProcedureRows
        ref={itemsRef}
        procedures={procedures}
        value={items}
        onChange={(next) => {
          onItemsChange(next)
          followProcedures(next)
        }}
        describe={({ durationMinutes }) => formatDuration(durationMinutes)}
        errors={errors.procedures}
      />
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
          hint={
            suggested > 0 && suggested === durationField.value
              ? 'Lo que suman las prestaciones'
              : undefined
          }
          {...durationField}
          onChange={({ target }) =>
            durationField.onChange(Number(target.value))
          }
        >
          {durationsWith(defaultValues.duration, durationField.value).map(
            (minutes) => (
              <option key={minutes} value={minutes}>
                {formatDuration(minutes)}
              </option>
            ),
          )}
        </SelectField>
      </div>
      {suggested > 0 && suggested !== durationField.value && (
        <div className="flex flex-wrap items-center gap-3">
          <p>Las prestaciones suman {formatDuration(suggested)}.</p>
          <button
            type="button"
            onClick={() => {
              setValue('duration', suggested)
              // This button disappears, so the focus needs another place.
              setFocus('duration')
            }}
            className={secondaryButton}
          >
            Usar esa duración
          </button>
        </div>
      )}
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
