import { useState } from 'react'
import type { PatientFile } from '@dental-clinic/shared'
import { formatDate } from '../../lib/format-date'
import { categoryLabels, contentUrl } from './patient-files.format'

type FileCardProps = { patientId: number; file: PatientFile }

export function FileCard({ patientId, file }: FileCardProps) {
  const { category, takenOn, description, name } = file

  return (
    <a
      href={contentUrl(patientId, file)}
      target="_blank"
      rel="noreferrer"
      className="block h-full overflow-hidden rounded-lg border border-line bg-surface hover:border-brand"
    >
      <Thumbnail patientId={patientId} file={file} />
      <div className="p-3 wrap-anywhere">
        <p className="font-medium">{categoryLabels[category]}</p>
        <p className="text-sm text-muted">{formatDate(takenOn)}</p>
        <p className="mt-1 line-clamp-2">{description ?? name}</p>
      </div>
    </a>
  )
}

function Thumbnail({ patientId, file }: FileCardProps) {
  const [isBroken, setIsBroken] = useState(false)
  const isImage = file.type !== 'application/pdf'

  return (
    <div className="flex h-40 items-center justify-center bg-ink">
      {isImage && !isBroken ? (
        <img
          src={contentUrl(patientId, file)}
          alt=""
          loading="lazy"
          onError={() => setIsBroken(true)}
          className="size-full object-contain"
        />
      ) : (
        <span className="text-xl font-semibold text-white">
          {isImage ? 'No se puede mostrar' : 'PDF'}
        </span>
      )}
    </div>
  )
}
