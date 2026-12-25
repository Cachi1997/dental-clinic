import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useParams } from 'react-router'
import {
  fileCategories,
  type FileCategory,
  type PatientFile,
} from '@dental-clinic/shared'
import { primaryButton } from '../../components/button-styles'
import { SelectField } from '../../components/fields'
import { PageHeader } from '../../components/PageHeader'
import { Loading, QueryError } from '../../components/QueryStatus'
import { usePatient } from '../patients/patients.queries'
import { FileCard } from './FileCard'
import { FileViewer } from './FileViewer'
import { categoryPlurals } from './patient-files.format'
import { usePatientFiles } from './patient-files.queries'
import { UploadForm } from './UploadForm'

export function FilesPage() {
  const id = Number(useParams().patientId)
  const [isUploading, setIsUploading] = useState(false)
  // What was just done.
  const [notice, setNotice] = useState<string | null>(null)
  const noticeRef = useRef<HTMLParagraphElement>(null)
  const patient = usePatient(id)
  const files = usePatientFiles(id)
  const failed = [files, patient].find(({ error }) => error)
  const name =
    patient.data && `${patient.data.lastName}, ${patient.data.firstName}`

  return (
    <>
      <PageHeader
        title={name ? `Archivos de ${name}` : 'Archivos'}
        back={{ to: `/pacientes/${id}`, label: name ?? 'Paciente' }}
        actions={
          files.data &&
          !isUploading && (
            <button
              type="button"
              onClick={() => {
                setNotice(null)
                setIsUploading(true)
              }}
              className={primaryButton}
            >
              Subir archivos
            </button>
          )
        }
      />
      {files.data && name ? (
        <>
          {isUploading && (
            <UploadForm
              patientId={id}
              patientName={name}
              onSaved={(count) => setNotice(savedNotice(count))}
              onClose={() => setIsUploading(false)}
            />
          )}
          <p
            ref={noticeRef}
            role="status"
            tabIndex={-1}
            className={notice ? 'mb-4' : undefined}
          >
            {notice}
          </p>
          <FileList
            patientId={id}
            files={files.data}
            onVoided={() => {
              setNotice('Se anuló el archivo.')
              // The card that had the focus is gone.
              noticeRef.current?.focus()
            }}
          />
        </>
      ) : failed?.error ? (
        <QueryError
          error={failed.error}
          isRetrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <Loading>Cargando los archivos…</Loading>
      )}
    </>
  )
}

const savedNotice = (count: number) => {
  if (count === 0) return null
  return count === 1 ? 'Se subió 1 archivo.' : `Se subieron ${count} archivos.`
}

type FileListProps = {
  patientId: number
  files: PatientFile[]
  onVoided: () => void
}

function FileList({ patientId, files, onVoided }: FileListProps) {
  const [openId, setOpenId] = useState<number | null>(null)
  const [category, setCategory] = useState<FileCategory | null>(null)
  const current = files.filter(({ voided }) => !voided)
  const voided = files.filter((file) => file.voided)
  const open = files.find(({ id }) => id === openId)
  const close = () => setOpenId(null)
  const counts = fileCategories
    .map((item) => ({
      category: item,
      count: current.filter((file) => file.category === item).length,
    }))
    .filter(({ count }) => count > 0)
  const shown = current.filter(
    (file) => category === null || file.category === category,
  )

  if (files.length === 0) {
    return <p className="text-muted">Todavía no tiene archivos.</p>
  }

  return (
    <>
      {counts.length > 1 && (
        <div className="mb-4 max-w-xs">
          <SelectField
            label="Mostrar"
            required
            value={category ?? ''}
            onChange={({ target }) =>
              setCategory((target.value || null) as FileCategory | null)
            }
          >
            <option value="">Todo ({current.length})</option>
            {counts.map((item) => (
              <option key={item.category} value={item.category}>
                {categoryPlurals[item.category]} ({item.count})
              </option>
            ))}
          </SelectField>
        </div>
      )}
      <FileGrid patientId={patientId} files={shown} onOpen={setOpenId} />
      {voided.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-brand pointer-coarse:py-3">
            Ver los anulados ({voided.length})
          </summary>
          <div className="mt-4">
            <FileGrid patientId={patientId} files={voided} onOpen={setOpenId} />
          </div>
        </details>
      )}
      {open && (
        <FileViewer
          patientId={patientId}
          files={open.voided ? voided : shown}
          file={open}
          onOpen={({ id }) => setOpenId(id)}
          onVoided={() => {
            // While it is open, nothing behind it can take the focus.
            flushSync(close)
            onVoided()
          }}
          onClose={close}
        />
      )}
    </>
  )
}

type FileGridProps = {
  patientId: number
  files: PatientFile[]
  onOpen: (id: number) => void
}

function FileGrid({ patientId, files, onOpen }: FileGridProps) {
  return (
    <ul className="grid grid-cols-2 gap-4 lg:grid-cols-3">
      {files.map((file) => (
        <li key={file.id}>
          <FileCard
            patientId={patientId}
            file={file}
            onOpen={() => onOpen(file.id)}
          />
        </li>
      ))}
    </ul>
  )
}
