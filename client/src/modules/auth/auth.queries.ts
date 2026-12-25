import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  sessionSchema,
  type ChangePassword,
  type Login,
  type Session,
  type Setup,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'
import { SESSION_KEY } from '../../lib/query-client'

// Who is using the page.
export const useSession = () =>
  useQuery({
    queryKey: SESSION_KEY,
    queryFn: () => request('/auth/session', sessionSchema),
  })

// What one user has seen does not stay in memory for the next one.
const useStartSession = () => {
  const queryClient = useQueryClient()
  return (session: Session) => {
    queryClient.removeQueries({
      predicate: ({ queryKey }) => queryKey[0] !== SESSION_KEY[0],
    })
    queryClient.setQueryData(SESSION_KEY, session)
  }
}

export const useLogin = () =>
  useMutation({
    mutationFn: (credentials: Login) =>
      request('/auth/login', sessionSchema, {
        method: 'POST',
        body: credentials,
      }),
    onSuccess: useStartSession(),
  })

export const useSetup = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (setup: Setup) =>
      request('/auth/setup', sessionSchema, { method: 'POST', body: setup }),
    onSuccess: useStartSession(),
    // Somebody else may have created the first user.
    onError: () => queryClient.invalidateQueries({ queryKey: SESSION_KEY }),
  })
}

export const useLogout = () =>
  useMutation({
    mutationFn: () =>
      request('/auth/logout', sessionSchema, { method: 'POST' }),
    onSuccess: useStartSession(),
  })

export const useChangePassword = () =>
  useMutation({
    mutationFn: (passwords: ChangePassword) =>
      request('/auth/password', sessionSchema, {
        method: 'PUT',
        body: passwords,
      }),
  })
