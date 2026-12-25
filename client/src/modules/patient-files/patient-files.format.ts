import {
  fileMessages,
  fileTypes,
  MAX_FILE_BYTES,
  type FileCategory,
  type PatientFile,
} from '@dental-clinic/shared'

export const categoryLabels: Record<FileCategory, string> = {
  RADIOGRAPH: 'Radiografía',
  PHOTO: 'Foto',
  CONSENT: 'Consentimiento',
  OTHER: 'Otro',
}

export const categoryPlurals: Record<FileCategory, string> = {
  RADIOGRAPH: 'Radiografías',
  PHOTO: 'Fotos',
  CONSENT: 'Consentimientos',
  OTHER: 'Otros',
}

const KB = 1024
const MB = KB * 1024

const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })

// '340 KB' or '2,3 MB'
export const formatSize = (bytes: number) =>
  bytes < MB
    ? `${Math.max(1, Math.round(bytes / KB))} KB`
    : `${decimal.format(bytes / MB)} MB`

// Why a file cannot be uploaded, before sending it. The API looks at the content
// too: here the type is only what its name says.
export const fileProblem = ({ size, type }: Pick<File, 'size' | 'type'>) => {
  if (!fileTypes.some((item) => item === type)) return fileMessages.wrongType
  if (size === 0) return fileMessages.empty
  if (size > MAX_FILE_BYTES) return fileMessages.tooBig
  return null
}

export const contentUrl = (patientId: number, { id }: PatientFile) =>
  `/api/patients/${patientId}/files/${id}/content`
