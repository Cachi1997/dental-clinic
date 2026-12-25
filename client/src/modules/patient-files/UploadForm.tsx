import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import {
  draftPatientFileSchema,
  fileCategories,
  fileMessages,
  fileTypes,
  today,
  type DraftPatientFile,
} from '@dental-clinic/shared'
import { primaryButton, secondaryButton } from '../../components/button-styles'
import { SelectField, TextAreaField, TextField } from '../../components/fields'
import { ApiError } from '../../lib/api'
import { categoryLabels, fileProblem, formatSize } from './patient-files.format'
import { useUploadFile } from './patient-files.queries'

type Chosen = { key: string; file: File; problem: string | null }

type UploadFormProps = {
  patientId: number
  patientName: string
  // With how many were uploaded.
  onSaved: (count: number) => void
  onClose: () => void
}

// Several files at once, with the same data. Each one is sent on its own, so a
// problem with one does not lose the others.
export function UploadForm({
  patientId,
  patientName,
  onSaved,
  onClose,
}: UploadFormProps) {
  const { mutateAsync: upload } = useUploadFile(patientId)
  const [chosen, setChosen] = useState<Chosen[]>([])
  const [missing, setMissing] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<
    z.input<typeof draftPatientFileSchema>,
    unknown,
    DraftPatientFile
  >({
    resolver: zodResolver(draftPatientFileSchema),
    defaultValues: { takenOn: today() },
  })
  const isUploading = progress !== null

  const choose = (files: File[]) => {
    setMissing(false)
    setChosen((before) => [
      ...before,
      ...files.map((file) => ({
        key: crypto.randomUUID(),
        file,
        problem: fileProblem(file),
      })),
    ])
  }
  const remove = (key: string) =>
    setChosen((before) => before.filter((item) => item.key !== key))

  const onSubmit = handleSubmit(
    async (draft) => {
      if (chosen.length === 0) {
        setMissing(true)
        return
      }
      const failed: Chosen[] = []
      for (const [index, item] of chosen.entries()) {
        const { file } = item
        setProgress(
          chosen.length === 1
            ? 'Subiendo…'
            : `Subiendo ${index + 1} de ${chosen.length}…`,
        )
        const problem =
          fileProblem(file) ??
          (await upload({ file, draft }).then(() => null, describeError))
        if (problem) failed.push({ ...item, problem })
      }
      setProgress(null)
      setChosen(failed)
      onSaved(chosen.length - failed.length)
      if (failed.length === 0) onClose()
    },
    () => setMissing(chosen.length === 0),
  )

  return (
    <form
      noValidate
      aria-label="Subir archivos"
      onSubmit={(event) => void onSubmit(event)}
      className="mb-6 max-w-2xl space-y-5 rounded-lg border border-line bg-surface p-4"
    >
      <p>
        Se guardan en la ficha de <strong>{patientName}</strong>.
      </p>
      <div>
        <label
          className={`${secondaryButton} focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${isUploading ? 'pointer-events-none opacity-60' : ''}`}
        >
          {chosen.length > 0 ? 'Agregar más archivos' : 'Elegir archivos'}
          <input
            type="file"
            multiple
            autoFocus
            accept={fileTypes.join(',')}
            disabled={isUploading}
            aria-describedby="files-note"
            aria-invalid={missing || undefined}
            onChange={({ target }) => {
              choose([...(target.files ?? [])])
              // Choosing the same one again has to count as a change.
              target.value = ''
            }}
            className="sr-only"
          />
        </label>
        <p
          id="files-note"
          className={`mt-2 text-sm ${missing ? 'text-danger' : 'text-muted'}`}
        >
          {missing
            ? fileMessages.missing
            : 'Imágenes JPG o PNG, o PDF, de hasta 15 MB. Podés elegir varios.'}
        </p>
        {chosen.length > 0 && (
          <ul className="mt-3 divide-y divide-line rounded-md border border-line">
            {chosen.map(({ key, file, problem }) => (
              <li
                key={key}
                className="flex items-start justify-between gap-4 px-3 py-2"
              >
                <div className="min-w-0 wrap-anywhere">
                  <p>
                    {file.name}{' '}
                    <span className="text-sm text-muted">
                      {formatSize(file.size)}
                    </span>
                  </p>
                  {problem && (
                    <p role="alert" className="text-sm text-danger">
                      {problem}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => remove(key)}
                  className="cursor-pointer rounded-sm py-1 text-sm font-medium text-brand hover:underline disabled:cursor-default disabled:opacity-60"
                >
                  Quitar<span className="sr-only"> {file.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <SelectField
          label="Qué es"
          required
          error={errors.category?.message}
          {...register('category')}
        >
          <option value="">Elegí qué es</option>
          {fileCategories.map((category) => (
            <option key={category} value={category}>
              {categoryLabels[category]}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Fecha"
          type="date"
          required
          max={today()}
          hint="El día en que se hizo, aunque sea viejo."
          error={errors.takenOn?.message}
          {...register('takenOn')}
        />
      </div>
      <TextAreaField
        label="Descripción"
        rows={2}
        hint="Por ejemplo: panorámica antes del implante."
        error={errors.description?.message}
        {...register('description')}
      />
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={isUploading} className={primaryButton}>
          {progress ?? 'Subir'}
        </button>
        <button
          type="button"
          disabled={isUploading}
          onClick={onClose}
          className={secondaryButton}
        >
          Cancelar
        </button>
      </div>
    </form>
  )
}

const describeError = (error: unknown) => {
  if (!(error instanceof ApiError)) throw error
  return error.fieldErrors.file ?? error.message
}
