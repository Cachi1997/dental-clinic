import type { ReactNode } from 'react'
import { primaryButton } from './button-styles'

type FormActionsProps = {
  // The general error of the form (errors.root), not one of a field.
  error?: string
  isSubmitting: boolean
  // A link or a button, depending on where the form is.
  cancel: ReactNode
}

export function FormActions({ error, isSubmitting, cancel }: FormActionsProps) {
  return (
    <>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}

      <div className="flex gap-3">
        <button type="submit" disabled={isSubmitting} className={primaryButton}>
          {isSubmitting ? 'Guardando…' : 'Guardar'}
        </button>
        {cancel}
      </div>
    </>
  )
}
