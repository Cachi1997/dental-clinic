import { useState } from 'react'
import type { PatientFile } from '@dental-clinic/shared'
import { formatDate } from '../../lib/format-date'
import { categoryLabels, contentUrl } from './patient-files.format'

type FileCardProps = {
  patientId: number
  file: PatientFile
  onOpen: () => void
}

export function FileCard({ patientId, file, onOpen }: FileCardProps) {
  const { category, takenOn, description, name, voided } = file

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-lg border border-line bg-surface text-left hover:border-brand"
    >
      <Thumbnail patientId={patientId} file={file} />
      <span className="block p-3 wrap-anywhere">
        <span className="block font-medium">{categoryLabels[category]}</span>
        <span className="block text-sm text-muted">{formatDate(takenOn)}</span>
        <span className="mt-1 line-clamp-2">{description ?? name}</span>
        {voided && (
          <span className="mt-1 block text-sm text-danger">
            Anulado: {voided.reason}
          </span>
        )}
      </span>
    </button>
  )
}

function Thumbnail({ patientId, file }: Omit<FileCardProps, 'onOpen'>) {
  const [isBroken, setIsBroken] = useState(false)
  const isImage = file.type !== 'application/pdf'

  return (
    <span className="flex h-40 w-full shrink-0 items-center justify-center bg-ink">
      {isImage && !isBroken ? (
        <img
          src={contentUrl(patientId, file)}
          alt=""
          loading="lazy"
          onError={() => setIsBroken(true)}
          className="size-full object-contain"
        />
      ) : (
        <span className="font-semibold text-white">
          {isImage ? 'No se puede mostrar' : 'PDF'}
        </span>
      )}
    </span>
  )
}
