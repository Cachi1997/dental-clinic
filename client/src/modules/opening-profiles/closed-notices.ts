import type { OpeningProfile, Practitioner } from '@dental-clinic/shared'
import {
  isOpenDuring,
  openRangesOn,
  practitionerRangesOn,
  type MinuteRange,
} from './open-ranges'
import { formatRanges } from './opening-profiles.format'

type Slot = {
  date: string
  range: MinuteRange
  practitioner?: Pick<Practitioner, 'id' | 'lastName'>
}

// Why an appointment is outside the opening hours. Empty when it is not.
export const closedNotices = (
  profiles: OpeningProfile[],
  { date, range, practitioner }: Slot,
) => {
  const notices: string[] = []

  const clinic = openRangesOn(profiles, date)
  if (!isOpenDuring(clinic, range)) {
    notices.push(
      clinic.length === 0
        ? 'El consultorio no abre ese día.'
        : `El consultorio abre ese día ${formatRanges(clinic)}.`,
    )
  }

  const own =
    practitioner && practitionerRangesOn(profiles, date, practitioner.id)
  if (own && !isOpenDuring(own, range)) {
    notices.push(
      own.length === 0
        ? `${practitioner.lastName} no atiende ese día.`
        : `${practitioner.lastName} atiende ese día ${formatRanges(own)}.`,
    )
  }

  return notices
}
