import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  scheduleBlockSchema,
  today,
  type DraftScheduleBlock,
} from '@dental-clinic/shared'
import { request } from '../../lib/api'

const URL = '/schedule-blocks'
const queryKey = ['schedule-blocks']
const blocksSchema = scheduleBlockSchema.array()

// The ones that take some time between two days, both included.
export const useScheduleBlocks = (from: string, to: string) =>
  useQuery({
    queryKey: [...queryKey, { from, to }],
    queryFn: () =>
      request(`${URL}?${new URLSearchParams({ from, to })}`, blocksSchema),
  })

// The ones that have not finished before today.
export const useCurrentBlocks = () =>
  useQuery({
    queryKey: [...queryKey, 'current'],
    queryFn: () =>
      request(`${URL}?${new URLSearchParams({ from: today() })}`, blocksSchema),
  })

export const useScheduleBlock = (id: number) =>
  useQuery({
    queryKey: [...queryKey, id],
    queryFn: () => request(`${URL}/${id}`, scheduleBlockSchema),
  })

const useInvalidateBlocks = () => {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey })
}

// Without an id it creates the block; with one it updates it.
export const useSaveScheduleBlock = (id?: number) =>
  useMutation({
    mutationFn: (draft: DraftScheduleBlock) =>
      id === undefined
        ? request(URL, scheduleBlockSchema, { method: 'POST', body: draft })
        : request(`${URL}/${id}`, scheduleBlockSchema, {
            method: 'PUT',
            body: draft,
          }),
    onSuccess: useInvalidateBlocks(),
  })

export const useDeleteScheduleBlock = (id: number) =>
  useMutation({
    // The answer has no content.
    mutationFn: () => request(`${URL}/${id}`, z.null(), { method: 'DELETE' }),
    // Also after an error: somebody else could have deleted it.
    onSettled: useInvalidateBlocks(),
  })
