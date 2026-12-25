import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  scheduleBlockSchema,
  today,
  type DraftScheduleBlock,
  type NewScheduleBlock,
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

// One for each week when it repeats.
export const useCreateScheduleBlocks = () =>
  useMutation({
    mutationFn: (draft: NewScheduleBlock) =>
      request(URL, blocksSchema, { method: 'POST', body: draft }),
    onSuccess: useInvalidateBlocks(),
  })

export const useUpdateScheduleBlock = (id: number) =>
  useMutation({
    mutationFn: (draft: DraftScheduleBlock) =>
      request(`${URL}/${id}`, scheduleBlockSchema, {
        method: 'PUT',
        body: draft,
      }),
    onSuccess: useInvalidateBlocks(),
  })

// A block by its id, or the weeks that are left of a series.
export const useDeleteScheduleBlocks = (
  target: { id: number } | { seriesId: string },
) =>
  useMutation({
    // The answer has no content.
    mutationFn: () =>
      request(
        'id' in target
          ? `${URL}/${target.id}`
          : `${URL}/series/${target.seriesId}`,
        z.null(),
        { method: 'DELETE' },
      ),
    // Also after an error: somebody else could have deleted it.
    onSettled: useInvalidateBlocks(),
  })
