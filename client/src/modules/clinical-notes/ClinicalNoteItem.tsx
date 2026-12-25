import { Link } from 'react-router'
import {
  attendedAt,
  type ClinicalNote,
  type ClinicalNoteVersion,
} from '@dental-clinic/shared'
import { secondaryButton, touchArea } from '../../components/button-styles'
import { formatMoment, formatTooth } from './clinical-notes.format'

const nameOf = ({ practitioner }: ClinicalNoteVersion) =>
  `${practitioner.firstName} ${practitioner.lastName}`

type ClinicalNoteItemProps = {
  note: ClinicalNote
  onCorrect: () => void
}

export function ClinicalNoteItem({ note, onCorrect }: ClinicalNoteItemProps) {
  const { previous } = note
  const original = previous.at(-1) ?? note
  const moment = formatMoment(attendedAt(note))

  return (
    <article>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div>
          <h2 className="font-semibold">{moment}</h2>
          <p className="text-sm text-muted">{nameOf(original)}</p>
        </div>
        <button type="button" onClick={onCorrect} className={secondaryButton}>
          Corregir
          <span className="sr-only"> la atención del {moment}</span>
        </button>
      </div>
      <NoteContent note={note} />
      {previous.length > 0 && (
        <div className="mt-4 border-t border-line pt-3 text-sm">
          <Correction note={note} />
          <details className="mt-2">
            <summary className="cursor-pointer text-brand pointer-coarse:py-3">
              {previous.length === 1
                ? 'Ver la versión anterior'
                : `Ver las ${previous.length} versiones anteriores`}
            </summary>
            <ol className="mt-3 space-y-4 border-l-2 border-line pl-4">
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
          </details>
        </div>
      )}
    </article>
  )
}

function Correction({ note }: { note: ClinicalNoteVersion }) {
  return (
    <p className="wrap-anywhere">
      Corregido el {formatMoment(note.recordedAt)} por {nameOf(note)}. Motivo:{' '}
      {note.correctionReason}
    </p>
  )
}

function NoteContent({ note }: { note: ClinicalNoteVersion }) {
  const { description, toothCode, instructions, treatmentPlanItem } = note

  return (
    <div className="mt-2 space-y-1">
      <p className="whitespace-pre-line wrap-anywhere">{description}</p>
      {toothCode !== null && (
        <p>
          <span className="text-muted">Pieza: </span>
          {formatTooth(toothCode)}
        </p>
      )}
      {instructions && (
        <p className="whitespace-pre-line wrap-anywhere">
          <span className="text-muted">Indicaciones: </span>
          {instructions}
        </p>
      )}
      {treatmentPlanItem && (
        <p>
          <span className="text-muted">Prestación: </span>
          {treatmentPlanItem.procedure.name},{' '}
          <Link
            to={`/presupuestos/${treatmentPlanItem.treatmentPlanId}`}
            className={`text-brand hover:underline ${touchArea}`}
          >
            presupuesto N.º {treatmentPlanItem.treatmentPlanId}
          </Link>
        </p>
      )}
    </div>
  )
}
