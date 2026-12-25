import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import type { Editing } from '../../components/EditableList'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { PatientAlert } from '../patients/PatientAlert'
import { usePatient } from '../patients/patients.queries'
import { useTreatmentPlans } from '../treatment-plans/treatment-plans.queries'
import { useClinicalNotes } from './clinical-notes.queries'
import { ClinicalNoteForm } from './ClinicalNoteForm'
import { ClinicalNoteItem } from './ClinicalNoteItem'

export function ClinicalHistoryPage() {
  const id = Number(useParams().patientId)
  // The note that is being corrected, or a new one.
  const [editing, setEditing] = useState<Editing>(null)
  const patient = usePatient(id)
  const notes = useClinicalNotes(id)
  const plans = useTreatmentPlans(id)
  const failed = [notes, patient, plans].find(({ error }) => error)
  const close = () => setEditing(null)
  const name =
    patient.data && `${patient.data.lastName}, ${patient.data.firstName}`

  return (
    <>
      <PageHeader
        title={name ? `Historia clínica de ${name}` : 'Historia clínica'}
        back={{ to: `/pacientes/${id}`, label: name ?? 'Paciente' }}
        actions={
          <div className="flex flex-wrap gap-3">
            {notes.data && editing !== 'new' && (
              <button
                type="button"
                onClick={() => setEditing('new')}
                className={primaryButton}
              >
                Registrar atención
              </button>
            )}
            <Link
              to={`/pacientes/${id}/odontograma`}
              className={secondaryButton}
            >
              Odontograma
            </Link>
            <Link to="imprimir" className={secondaryButton}>
              Imprimir
            </Link>
          </div>
        }
      />
      {notes.data && patient.data && plans.data ? (
        <>
          <PatientAlert patient={patient.data} />
          {editing === 'new' && (
            <div className="mb-4 rounded-lg border border-line bg-surface p-4">
              <ClinicalNoteForm
                patientId={id}
                plans={plans.data}
                onClose={close}
              />
            </div>
          )}
          {notes.data.length > 0 ? (
            <ol className="space-y-4">
              {notes.data.map((note) => (
                <li
                  key={note.id}
                  className="rounded-lg border border-line bg-surface p-4"
                >
                  {editing === note.id ? (
                    <ClinicalNoteForm
                      patientId={id}
                      plans={plans.data}
                      note={note}
                      onClose={close}
                    />
                  ) : (
                    <ClinicalNoteItem
                      note={note}
                      onCorrect={() => setEditing(note.id)}
                    />
                  )}
                </li>
              ))}
            </ol>
          ) : (
            editing !== 'new' && (
              <p className="text-muted">Todavía no hay atenciones.</p>
            )
          )}
        </>
      ) : failed?.error ? (
        <QueryError
          error={failed.error}
          isRetrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Loading>Cargando la historia clínica…</Loading>
      )}
    </>
  )
}
