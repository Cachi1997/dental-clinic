import { Link } from 'react-router'
import type { ClinicalNoteVersion } from '@dental-clinic/shared'
import { touchArea } from '../../components/button-styles'
import { formatMoment, formatTooth, nameOf } from './clinical-notes.format'

export function Correction({ note }: { note: ClinicalNoteVersion }) {
  return (
    <p className="wrap-anywhere">
      Corregido el {formatMoment(note.recordedAt)} por {nameOf(note)}. Motivo:{' '}
      {note.correctionReason}
    </p>
  )
}

export function NoteContent({ note }: { note: ClinicalNoteVersion }) {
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
            className={`text-brand hover:underline print:text-ink ${touchArea}`}
          >
            presupuesto N.º {treatmentPlanItem.treatmentPlanId}
          </Link>
        </p>
      )}
    </div>
  )
}
