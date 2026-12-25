import type { ReactNode } from 'react'
import { useParams } from 'react-router'
import {
  attendedAt,
  clinicDate,
  today,
  type ClinicalNote,
  type Patient,
  type ToothRecord,
} from '@dental-clinic/shared'
import { primaryButton } from '../../components/button-styles'
import { Letterhead } from '../../components/Letterhead'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatDate } from '../../lib/format-date'
import { formatDocument } from '../../lib/format-document'
import { ChartLegend } from '../odontogram/ChartLegend'
import { Findings } from '../odontogram/Findings'
import {
  dentitionToShow,
  describeTooth,
  examsOf,
  isHealthy,
  latestRecords,
} from '../odontogram/odontogram'
import { useToothRecords } from '../odontogram/odontogram.queries'
import { ToothChart } from '../odontogram/ToothChart'
import { PatientAlert } from '../patients/PatientAlert'
import { PatientDetails } from '../patients/PatientDetails'
import { usePatient } from '../patients/patients.queries'
import { formatMoment, formatTooth, nameOf } from './clinical-notes.format'
import { useClinicalNotes } from './clinical-notes.queries'
import { Correction, NoteContent } from './NoteContent'

// The whole history of a patient as a document, for when they ask for a copy.
// The browser can also save it as a PDF.
export function PrintHistoryPage() {
  const id = Number(useParams().patientId)
  const patient = usePatient(id)
  const notes = useClinicalNotes(id)
  const records = useToothRecords(id)
  const queries = [patient, notes, records]
  const failed = queries.find(({ error }) => error)
  const isReady = Boolean(patient.data && notes.data && records.data)
  const name =
    patient.data && `${patient.data.lastName}, ${patient.data.firstName}`

  return (
    <div className="print:[page:history]">
      <Letterhead />
      <PageHeader
        title={name ? `Historia clínica de ${name}` : 'Historia clínica'}
        back={{ to: `/pacientes/${id}/historia`, label: 'Historia clínica' }}
        actions={
          isReady && (
            <button
              type="button"
              // What is on the screen can be from before.
              disabled={queries.some(({ isFetching }) => isFetching)}
              onClick={() => window.print()}
              className={primaryButton}
            >
              Imprimir
            </button>
          )
        }
      />
      {patient.data && notes.data && records.data ? (
        <>
          <p className="mb-6 max-w-2xl text-muted print:hidden">
            Así sale en papel. Para guardarla como archivo, elegí “Guardar como
            PDF” en la lista de impresoras. No incluye las radiografías ni los
            demás archivos: se descargan desde “Archivos”.
          </p>
          <History
            patient={patient.data}
            notes={notes.data}
            records={records.data}
          />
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
    </div>
  )
}

type HistoryProps = {
  patient: Patient
  notes: ClinicalNote[]
  records: ToothRecord[]
}

function History({ patient, notes, records }: HistoryProps) {
  // On paper it is read from the beginning.
  const inOrder = notes.toSorted((a, b) =>
    attendedAt(a).localeCompare(attendedAt(b)),
  )

  return (
    <>
      <PatientAlert patient={patient} />
      <PatientDetails patient={patient} />
      <Section title="Atenciones">
        {inOrder.length > 0 ? (
          <ol className="divide-y divide-line">
            {inOrder.map((note) => (
              <li key={note.id} className="py-4 first:pt-0">
                <Note note={note} />
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted">Todavía no hay atenciones.</p>
        )}
      </Section>
      <Section title="Odontograma">
        {records.length > 0 ? (
          <Odontogram patient={patient} records={records} />
        ) : (
          <p className="text-muted">Todavía no se revisó ninguna pieza.</p>
        )}
      </Section>
      <div className="mt-10 break-inside-avoid">
        {/* It can end up alone on the last sheet. */}
        <p>
          Copia de la historia clínica de {patient.lastName},{' '}
          {patient.firstName} ({formatDocument(patient)}), emitida el{' '}
          {formatDate(today())}.
        </p>
        <p className="mt-20 hidden w-72 border-t border-ink pt-1 text-center text-sm print:block">
          Firma y sello del profesional
        </p>
      </div>
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 break-after-avoid text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

// With everything that was corrected, which on the screen is folded.
function Note({ note }: { note: ClinicalNote }) {
  const { previous } = note

  return (
    <article>
      <h3 className="break-after-avoid font-semibold">
        {formatMoment(attendedAt(note))}
        <span className="font-normal">
          {' '}
          · {nameOf(previous.at(-1) ?? note)}
        </span>
      </h3>
      <NoteContent note={note} />
      {previous.length > 0 && (
        <div className="mt-3 text-sm">
          <Correction note={note} />
          <p className="mt-2 break-after-avoid font-medium">
            {previous.length === 1
              ? 'Versión anterior'
              : 'Versiones anteriores'}
          </p>
          <ol className="mt-1 space-y-3 border-l-2 border-line pl-4">
            {previous.map((version) => (
              <li key={version.id}>
                <p className="text-muted">
                  Escrito el {formatMoment(version.recordedAt)} por{' '}
                  {nameOf(version)}
                </p>
                <NoteContent note={version} />
                {version.correctionReason && <Correction note={version} />}
              </li>
            ))}
          </ol>
        </div>
      )}
    </article>
  )
}

function Odontogram({ patient, records }: Omit<HistoryProps, 'notes'>) {
  const latest = latestRecords(records)

  return (
    <>
      <div className="break-inside-avoid">
        <ToothChart
          view={dentitionToShow(patient.birthDate, today(), records)}
          records={latest}
        />
        <ChartLegend />
      </div>
      <Findings
        records={[...latest.values()].sort((a, b) => a.toothCode - b.toothCode)}
      />
      <h3 className="mt-8 mb-3 break-after-avoid font-semibold">
        Historial del odontograma
      </h3>
      <ol className="space-y-4">
        {examsOf(records).map((exam) => (
          <li key={exam[0]!.id}>
            <Exam records={exam} />
          </li>
        ))}
      </ol>
    </>
  )
}

// What was marked in a day. The healthy ones go together: the first time they
// can be the whole mouth.
function Exam({ records }: { records: ToothRecord[] }) {
  const [first] = records
  const isPlain = (record: ToothRecord) =>
    isHealthy(record) && record.notes === null
  const healthy = records.filter(isPlain)

  return (
    <>
      <p className="break-after-avoid font-medium">
        {formatDate(clinicDate(first!.recordedAt))}
        <span className="font-normal"> · {nameOf(first!)}</span>
      </p>
      <ul>
        {records
          .filter((record) => !isPlain(record))
          .map((record) => (
            <li key={record.id} className="wrap-anywhere">
              {formatTooth(record.toothCode)}:{' '}
              {describeTooth(record.toothCode, record)}
              {record.notes && (
                <span className="whitespace-pre-line"> {record.notes}</span>
              )}
            </li>
          ))}
        {healthy.length > 0 && (
          <li>Sanas: {healthy.map(({ toothCode }) => toothCode).join(', ')}</li>
        )}
      </ul>
    </>
  )
}
