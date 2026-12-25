import { useState, type Ref } from 'react'
import type { Appointment, Patient } from '@dental-clinic/shared'
import { secondaryButton } from '../../components/button-styles'
import { TextField } from '../../components/fields'
import { formatDocument } from '../../lib/format-document'
import { useDebounced } from '../../lib/use-debounced'
import { formatPhone } from '../patients/patients.format'
import { usePatients } from '../patients/patients.queries'

const MIN_LETTERS = 2
const MAX_RESULTS = 8

type PatientPickerProps = {
  // The one chosen at the beginning, as the appointment has it.
  defaultPatient?: Appointment['patient']
  onChange: (patientId: number | undefined) => void
  error?: string
  ref?: Ref<HTMLInputElement>
}

// Searches the patients and keeps the chosen one on screen.
export function PatientPicker({
  defaultPatient,
  onChange,
  error,
  ref,
}: PatientPickerProps) {
  const [patient, setPatient] = useState<
    Patient | Appointment['patient'] | null
  >(defaultPatient ?? null)
  const [text, setText] = useState('')

  const choose = (next: Patient | null) => {
    setPatient(next)
    onChange(next?.id)
  }

  if (patient) {
    return (
      <div>
        <p className="mb-1 font-medium">Paciente</p>
        <div className="flex items-center justify-between gap-4 rounded-md border border-line bg-surface p-3">
          <div className="min-w-0 wrap-anywhere">
            <p className="font-medium">
              {patient.lastName}, {patient.firstName}
            </p>
            <p className="text-muted">
              {'documentNumber' in patient
                ? formatDocument(patient)
                : formatPhone(patient.phone)}
            </p>
          </div>
          <button
            type="button"
            // Only after choosing: the search that had the focus is gone.
            autoFocus={patient !== defaultPatient}
            aria-label="Cambiar paciente"
            onClick={() => choose(null)}
            className={secondaryButton}
          >
            Cambiar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <TextField
        ref={ref}
        type="search"
        label="Paciente"
        required
        autoFocus
        hint="Buscá por nombre o documento."
        error={error}
        value={text}
        onChange={(event) => setText(event.target.value)}
        // Enter would send the form before choosing a patient.
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.preventDefault()
        }}
      />
      <PatientOptions text={text} onChoose={choose} />
    </div>
  )
}

function PatientOptions({
  text,
  onChoose,
}: {
  text: string
  onChoose: (patient: Patient) => void
}) {
  const search = useDebounced(text.trim())
  const enabled = search.length >= MIN_LETTERS
  const { data, error } = usePatients(search, { enabled })

  if (!enabled) return null
  if (!data) {
    return (
      <p role="status" className="mt-2 text-muted">
        {error ? error.message : 'Buscando…'}
      </p>
    )
  }

  return (
    <>
      <p role="status" className="mt-2 text-sm text-muted">
        {data.total === 0
          ? 'Ningún paciente coincide con la búsqueda.'
          : data.total > MAX_RESULTS
            ? `Se muestran ${MAX_RESULTS} de ${data.total}. Escribí más para acotar.`
            : 'Elegí un paciente:'}
      </p>
      {data.total > 0 && (
        <ul className="mt-1 divide-y divide-line overflow-hidden rounded-md border border-line bg-surface">
          {data.patients.slice(0, MAX_RESULTS).map((patient) => (
            <li key={patient.id}>
              <button
                type="button"
                onClick={() => onChoose(patient)}
                className="flex w-full cursor-pointer flex-wrap justify-between gap-x-4 px-3 py-2 text-left pointer-coarse:py-3 -outline-offset-2 hover:bg-canvas"
              >
                <span className="font-medium wrap-anywhere">
                  {patient.lastName}, {patient.firstName}
                </span>
                <span className="text-muted">{formatDocument(patient)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
