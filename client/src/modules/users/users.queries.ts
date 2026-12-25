import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { userSchema, type DraftUser, type NewUser } from '@dental-clinic/shared'
import { request } from '../../lib/api'
import { SESSION_KEY } from '../../lib/query-client'

const usersSchema = userSchema.array()

export const useUsers = () =>
  useQuery({
    queryKey: ['users'],
    queryFn: () => request('/users', usersSchema),
  })

// Without an id it creates the user, with a password; with one it updates it.
export const useSaveUser = (id?: number) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (user: DraftUser | NewUser) =>
      id === undefined
        ? request('/users', userSchema, { method: 'POST', body: user })
        : request(`/users/${id}`, userSchema, { method: 'PUT', body: user }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['users'] }),
        // It may be the one who is using the page.
        queryClient.invalidateQueries({ queryKey: SESSION_KEY }),
      ]),
  })
}

export const useResetPassword = (id: number) =>
  useMutation({
    mutationFn: (password: string) =>
      request(`/users/${id}/password`, z.null(), {
        method: 'PUT',
        body: { password },
      }),
  })
