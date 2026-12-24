import type { Practitioner } from '@dental-clinic/shared'

// The profiles belong to the clinic, or to the practitioner in the URL:
// /horarios?profesional=3
export const OWNER_PARAM = 'profesional'

export const profilesUrl = (practitionerId: number | null) =>
  practitionerId === null
    ? '/horarios'
    : `/horarios?${OWNER_PARAM}=${practitionerId}`

export const findOwner = (
  practitioners: Practitioner[],
  id: string | number | null,
) => practitioners.find((item) => String(item.id) === String(id))

export const ownerName = (practitioner: Practitioner | undefined) =>
  practitioner
    ? `${practitioner.lastName}, ${practitioner.firstName}`
    : 'Consultorio'
