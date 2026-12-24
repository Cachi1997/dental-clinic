import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  openingProfileSchema,
  type DraftOpeningProfile,
  type NewOpeningProfile,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'

const URL = '/opening-profiles'
const queryKey = ['opening-profiles']
const profilesSchema = openingProfileSchema.array()

export const useOpeningProfiles = () =>
  useQuery({ queryKey, queryFn: () => request(URL, profilesSchema) })

const useInvalidateProfiles = () => {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey })
}

export const useCreateOpeningProfile = () =>
  useMutation({
    mutationFn: (draft: NewOpeningProfile) =>
      request(URL, openingProfileSchema, { method: 'POST', body: draft }),
    onSuccess: useInvalidateProfiles(),
  })

export const useUpdateOpeningProfile = (id: number) =>
  useMutation({
    mutationFn: (draft: DraftOpeningProfile) =>
      request(`${URL}/${id}`, openingProfileSchema, {
        method: 'PUT',
        body: draft,
      }),
    onSuccess: useInvalidateProfiles(),
  })

export const useSetDefaultProfile = () =>
  useMutation({
    mutationFn: ({ id, isDefault }: { id: number; isDefault: boolean }) =>
      request(`${URL}/${id}/default`, openingProfileSchema, {
        method: 'PUT',
        body: { isDefault },
      }),
    onSuccess: useInvalidateProfiles(),
  })
