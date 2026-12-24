import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from './api'

// Shows a failed save in the form: next to each field when the API says which
// one is wrong, or as a general error (errors.root). A 409 without fields means
// that a unique value is taken, and `uniqueField` is the field that holds it. A
// form without one shows it as a general error.
export const showApiError = <T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  uniqueField?: Path<T>,
) => {
  if (!(error instanceof ApiError)) throw error

  const fieldErrors = Object.entries(error.fieldErrors)
  if (fieldErrors.length > 0) {
    fieldErrors.forEach(([field, message], index) =>
      setError(field as Path<T>, { message }, { shouldFocus: index === 0 }),
    )
  } else if (error.status === 409 && uniqueField) {
    setError(uniqueField, { message: error.message }, { shouldFocus: true })
  } else {
    setError('root', { message: error.message })
  }
}
