import { QueryClient } from '@tanstack/react-query'
import { ApiError } from './api'

const MAX_RETRIES = 2

// Only failures that can go away on their own are retried: no response, or a
// server error. A 404 would answer the same every time.
export const shouldRetry = (failureCount: number, error: Error) =>
  error instanceof ApiError &&
  (error.status === 0 || error.status >= 500) &&
  failureCount < MAX_RETRIES

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetry } },
})
