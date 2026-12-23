import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  openingProfileSchema,
  type DraftOpeningProfile,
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

// Without an id it creates the profile; with one it updates it.
export const useSaveOpeningProfile = (id?: number) =>
  useMutation({
    mutationFn: (draft: DraftOpeningProfile) =>
      id === undefined
        ? request(URL, openingProfileSchema, { method: 'POST', body: draft })
        : request(`${URL}/${id}`, openingProfileSchema, {
            method: 'PUT',
            body: draft,
          }),
    onSuccess: useInvalidateProfiles(),
  })

export const useMakeDefaultProfile = () =>
  useMutation({
    mutationFn: (id: number) =>
      request(`${URL}/${id}/default`, openingProfileSchema, { method: 'PUT' }),
    onSuccess: useInvalidateProfiles(),
  })
