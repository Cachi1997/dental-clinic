import { useId, useState } from 'react'
import type { PatientFile } from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { Modal } from '../../components/Modal'
import { formatDate } from '../../lib/format-date'
import { formatMoment } from '../clinical-notes/clinical-notes.format'
import { categoryLabels, contentUrl, formatSize } from './patient-files.format'
import { VoidForm } from './VoidForm'
import { ZoomableImage } from './ZoomableImage'

type FileViewerProps = {
  patientId: number
  // The ones that it goes through, and which one is open.
  files: PatientFile[]
  file: PatientFile
  onOpen: (file: PatientFile) => void
  onVoided: () => void
  onClose: () => void
}

// A file as big as the screen.
export function FileViewer({
  patientId,
  files,
  file,
  onOpen,
  onVoided,
  onClose,
}: FileViewerProps) {
  const titleId = useId()
  // Kept with its file, so opening another one leaves the form behind.
  const [voiding, setVoiding] = useState<number | null>(null)
  const { category, takenOn, description, voided, practitioner } = file
  const position = files.findIndex(({ id }) => id === file.id)
  const url = contentUrl(patientId, file)
  const go = (step: number) => {
    const next = files[position + step]
    if (next) onOpen(next)
  }

  return (
    <Modal
      labelledBy={titleId}
      onClose={onClose}
      className="h-dvh max-h-none w-full max-w-none bg-surface text-ink"
    >
      <div className="flex h-full flex-col">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line px-4 py-3">
          <h2 id={titleId} className="text-lg font-semibold">
            {categoryLabels[category]} del {formatDate(takenOn)}
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            {files.length > 1 && (
              <>
                <button
                  type="button"
                  disabled={position <= 0}
                  onClick={() => go(-1)}
                  className={secondaryButton}
                >
                  Anterior
                </button>
                <span role="status" className="text-sm text-muted">
                  {position + 1} de {files.length}
                </span>
                <button
                  type="button"
                  disabled={position === files.length - 1}
                  onClick={() => go(1)}
                  className={secondaryButton}
                >
                  Siguiente
                </button>
              </>
            )}
            <button type="button" onClick={onClose} className={primaryButton}>
              Cerrar
            </button>
          </div>
        </div>
        {file.type === 'application/pdf' ? (
          <div className="flex min-h-0 flex-1 items-center justify-center bg-canvas p-4">
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className={primaryButton}
            >
              Abrir el PDF
            </a>
          </div>
        ) : (
          // The key starts each one without zoom.
          <ZoomableImage
            key={file.id}
            src={url}
            alt={description ?? file.name}
          />
        )}
        <div className="max-h-1/2 overflow-y-auto border-t border-line px-4 py-3">
          {voided && (
            <p className="mb-2 text-danger wrap-anywhere">
              Anulado el {formatDate(voided.on)}. Motivo: {voided.reason}
            </p>
          )}
          {voiding === file.id ? (
            <VoidForm
              patientId={patientId}
              file={file}
              onVoided={onVoided}
              onClose={() => setVoiding(null)}
            />
          ) : (
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div className="min-w-0 wrap-anywhere">
                {description && (
                  <p className="whitespace-pre-line">{description}</p>
                )}
                <p className="text-sm text-muted">
                  {file.name} · {formatSize(file.size)} · Subido el{' '}
                  {formatMoment(file.uploadedAt)} por {practitioner.firstName}{' '}
                  {practitioner.lastName}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <a href={url} download={file.name} className={secondaryButton}>
                  Descargar
                </a>
                {!voided && (
                  <button
                    type="button"
                    onClick={() => setVoiding(file.id)}
                    className={secondaryButton}
                  >
                    Anular
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
