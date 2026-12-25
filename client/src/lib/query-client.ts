import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import type { Session } from '@dental-clinic/shared'
import { ApiError } from './api'

export const SESSION_KEY = ['session']

const MAX_RETRIES = 2

// Only failures that can go away on their own are retried: no response, or a
// server error. A 404 would answer the same every time.
export const shouldRetry = (failureCount: number, error: Error) =>
  error instanceof ApiError &&
  (error.status === 0 || error.status >= 500) &&
  failureCount < MAX_RETRIES

// A 401 means that the session ended, whatever was being asked for. Without a
// user, AppLayout shows the login.
const onError = (error: Error) => {
  if (!(error instanceof ApiError) || error.status !== 401) return
  queryClient.setQueryData<Session>(
    SESSION_KEY,
    (session) => session && { ...session, user: null },
  )
}

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: { queries: { retry: shouldRetry } },
})
