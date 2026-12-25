import { useState } from 'react'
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
import { categoryPlurals } from './patient-files.format'
import { usePatientFiles } from './patient-files.queries'
import { UploadForm } from './UploadForm'

export function FilesPage() {
  const id = Number(useParams().patientId)
  const [isUploading, setIsUploading] = useState(false)
  const [saved, setSaved] = useState(0)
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
                setSaved(0)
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
              onSaved={setSaved}
              onClose={() => setIsUploading(false)}
            />
          )}
          <p role="status" className={saved > 0 ? 'mb-4' : undefined}>
            {saved === 1 && 'Se subió 1 archivo.'}
            {saved > 1 && `Se subieron ${saved} archivos.`}
          </p>
          <FileList patientId={id} files={files.data} />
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

type FileListProps = { patientId: number; files: PatientFile[] }

function FileList({ patientId, files }: FileListProps) {
  const [category, setCategory] = useState<FileCategory | null>(null)
  const current = files.filter(({ voided }) => !voided)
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
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {shown.map((file) => (
          <li key={file.id}>
            <FileCard patientId={patientId} file={file} />
          </li>
        ))}
      </ul>
    </>
  )
}
