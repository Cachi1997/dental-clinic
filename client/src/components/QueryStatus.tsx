import { ApiError } from '../lib/api'
import { primaryButton } from './button-styles'

export function Loading({ children }: { children: string }) {
  return (
    <p role="status" className="text-muted">
      {children}
    </p>
  )
}

type QueryErrorProps = {
  error: Error
  isRetrying: boolean
  onRetry: () => void
}

export function QueryError({ error, isRetrying, onRetry }: QueryErrorProps) {
  // Asking again for something that does not exist gives the same answer.
  const canRetry = !(error instanceof ApiError && error.status === 404)

  return (
    <div role="alert">
      <p className="mb-3">{error.message}</p>
      {canRetry && (
        <button
          type="button"
          disabled={isRetrying}
          onClick={onRetry}
          className={primaryButton}
        >
          Reintentar
        </button>
      )}
    </div>
  )
}
