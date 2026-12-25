import { useRef, useState, type Ref } from 'react'
import { useParams } from 'react-router'
import { today, type Patient, type ToothRecord } from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { SelectField } from '../../components/fields'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { formatTooth } from '../clinical-notes/clinical-notes.format'
import { PatientAlert } from '../patients/PatientAlert'
import { usePatient } from '../patients/patients.queries'
import { ChartLegend } from './ChartLegend'
import {
  describeTooth,
  healthySurfaces,
  isHealthy,
  latestRecords,
  quadrantsOf,
  usualDentition,
  type DentitionView,
} from './odontogram'
import { useSaveToothRecords, useToothRecords } from './odontogram.queries'
import { ToothChart } from './ToothChart'
import { ToothPanel } from './ToothPanel'

const viewLabels: Record<DentitionView, string> = {
  PERMANENT: 'Permanentes',
  PRIMARY: 'De leche',
  BOTH: 'Permanentes y de leche',
}

export function OdontogramPage() {
  const id = Number(useParams().patientId)
  const patient = usePatient(id)
  const records = useToothRecords(id)
  const failed = [records, patient].find(({ error }) => error)
  const name =
    patient.data && `${patient.data.lastName}, ${patient.data.firstName}`

  return (
    <>
      <PageHeader
        title={name ? `Odontograma de ${name}` : 'Odontograma'}
        back={{ to: `/pacientes/${id}`, label: name ?? 'Paciente' }}
      />
      {patient.data && records.data ? (
        <>
          <PatientAlert patient={patient.data} />
          <Odontogram patient={patient.data} records={records.data} />
        </>
      ) : failed?.error ? (
        <QueryError
          error={failed.error}
          isRetrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Loading>Cargando el odontograma…</Loading>
      )}
    </>
  )
}

type OdontogramProps = { patient: Patient; records: ToothRecord[] }

function Odontogram({ patient, records }: OdontogramProps) {
  const [view, setView] = useState(() =>
    usualDentition(patient.birthDate, today()),
  )
  const [selected, setSelected] = useState<number | null>(null)
  const findingsRef = useRef<HTMLHeadingElement>(null)
  const latest = latestRecords(records)
  const codes = quadrantsOf(view).flatMap((quadrant) => quadrant.codes)
  const unmarked = codes.filter((code) => !latest.has(code))

  return (
    <>
      <div className="mb-4 max-w-xs">
        <SelectField
          label="Dientes"
          required
          value={view}
          onChange={({ target }) => setView(target.value as DentitionView)}
        >
          {Object.entries(viewLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
      </div>
      <p className="mb-2 text-sm text-muted">
        Tocá una pieza para marcarla. Se ve como al mirar al paciente de frente:
        su lado derecho está a la izquierda.
      </p>
      <ToothChart view={view} records={latest} onSelect={setSelected} />
      <ChartLegend />
      {/* With both, many of them are not in the mouth. */}
      {view !== 'BOTH' && unmarked.length > 0 && (
        <MarkHealthy
          key={view}
          patientId={patient.id}
          codes={unmarked}
          onSaved={() => findingsRef.current?.focus()}
        />
      )}
      <Findings
        headingRef={findingsRef}
        records={codes.flatMap((code) => latest.get(code) ?? [])}
      />
      {selected !== null && (
        <ToothPanel
          patientId={patient.id}
          code={selected}
          record={latest.get(selected)}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  )
}

// To mark the ones with something first, and all the others at once.
function MarkHealthy({
  patientId,
  codes,
  onSaved,
}: {
  patientId: number
  codes: number[]
  // This disappears then, so the focus needs another place.
  onSaved: () => void
}) {
  const [isConfirming, setIsConfirming] = useState(false)
  const { mutateAsync: save, error, isPending } = useSaveToothRecords(patientId)

  if (!isConfirming) {
    return (
      <button
        type="button"
        onClick={() => setIsConfirming(true)}
        className={`mt-5 ${secondaryButton}`}
      >
        Marcar como sanas las que faltan revisar
      </button>
    )
  }

  return (
    <div className="mt-5 rounded-lg border border-line bg-surface p-4">
      <p>
        {codes.length === 1
          ? 'Va a quedar como sana 1 pieza.'
          : `Van a quedar como sanas ${codes.length} piezas.`}{' '}
        Si le falta alguna, por ejemplo una muela de juicio, marcala antes como
        ausente.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-danger">
          {error.message}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="button"
          autoFocus
          disabled={isPending}
          onClick={() =>
            void save(
              codes.map((toothCode) => ({
                toothCode,
                condition: 'NATURAL',
                surfaces: healthySurfaces,
                notes: null,
              })),
            ).then(onSaved, () => undefined)
          }
          className={primaryButton}
        >
          Marcar como sanas
        </button>
        <button
          type="button"
          onClick={() => setIsConfirming(false)}
          className={secondaryButton}
        >
          Cancelar
        </button>
      </div>
    </div>
  )
}

// The same as the drawing, with words.
function Findings({
  records,
  headingRef,
}: {
  records: ToothRecord[]
  headingRef: Ref<HTMLHeadingElement>
}) {
  const findings = records.filter(
    (record) => !isHealthy(record) || record.notes !== null,
  )

  return (
    <section aria-labelledby="findings" className="mt-8">
      <h2
        id="findings"
        ref={headingRef}
        tabIndex={-1}
        className="mb-3 text-lg font-semibold"
      >
        Hallazgos
      </h2>
      {findings.length > 0 ? (
        <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
          {findings.map((record) => (
            <li key={record.id} className="px-4 py-3 wrap-anywhere">
              <p className="font-medium">{formatTooth(record.toothCode)}</p>
              <p>{describeTooth(record.toothCode, record)}</p>
              {record.notes && (
                <p className="whitespace-pre-line text-muted">{record.notes}</p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">
          {records.length > 0
            ? 'Todo lo revisado está sano.'
            : 'Todavía no se revisó ninguna pieza.'}
        </p>
      )}
    </section>
  )
}
