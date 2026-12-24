import { z } from 'zod'
import {
  addDays,
  clinicDate,
  clinicMoment,
  clinicTime,
  isAllDay,
  optionalDate,
  optionalId,
  optionalText,
  type DraftScheduleBlock,
  type ScheduleBlock,
} from '@dental-clinic/shared'
import { lastDay } from './schedule-blocks.format'

// The form asks for whole days, or for some hours of one day. The API receives
// when the block starts and when it ends.
export const blockFormSchema = z
  .object({
    practitionerId: optionalId,
    isAllDay: z.boolean(),
    startsOn: z.iso.date('Elegí la fecha'),
    // Without it, the block is for one day.
    endsOn: optionalDate,
    startTime: z.string(),
    endTime: z.string(),
    reason: optionalText,
  })
  .superRefine((block, context) => {
    const report = (path: string, message: string) =>
      context.addIssue({ code: 'custom', path: [path], message })

    if (block.isAllDay) {
      if (block.endsOn && block.endsOn < block.startsOn) {
        report('endsOn', 'No puede ser anterior al primer día')
      }
      return
    }
    if (!block.startTime) report('startTime', 'Indicá la hora')
    if (!block.endTime) report('endTime', 'Indicá la hora')
    else if (block.endTime <= block.startTime) {
      report('endTime', 'Tiene que ser después de la hora de inicio')
    }
  })
  .transform(({ practitionerId, reason, ...block }): DraftScheduleBlock => {
    const [startsAt, endsAt] = block.isAllDay
      ? [
          clinicMoment(block.startsOn, '00:00'),
          clinicMoment(addDays(block.endsOn ?? block.startsOn, 1), '00:00'),
        ]
      : [
          clinicMoment(block.startsOn, block.startTime),
          clinicMoment(block.startsOn, block.endTime),
        ]
    return {
      practitionerId,
      reason,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
    }
  })

export type BlockFormValues = z.input<typeof blockFormSchema>

export const emptyBlock: BlockFormValues = {
  practitionerId: null,
  isAllDay: true,
  startsOn: '',
  endsOn: null,
  startTime: '',
  endTime: '',
  reason: '',
}

export const toFormValues = (block: ScheduleBlock): BlockFormValues => {
  const allDay = isAllDay(block)
  const startsOn = clinicDate(block.startsAt)
  const last = lastDay(block)
  return {
    practitionerId: block.practitioner?.id ?? null,
    isAllDay: allDay,
    startsOn,
    endsOn: allDay && last !== startsOn ? last : null,
    startTime: allDay ? '' : clinicTime(block.startsAt),
    endTime: allDay ? '' : clinicTime(block.endsAt),
    reason: block.reason ?? '',
  }
}
