import { PATIENTS_PER_PAGE } from '@dental-clinic/shared'

const PARAM = 'pagina'

// The page is in the URL, so the back button returns to it from a patient. A
// new search replaces the whole query, and so it starts at the first one.
export const parsePage = (params: URLSearchParams) => {
  const text = params.get(PARAM) ?? ''
  return /^[1-9]\d{0,5}$/.test(text) ? Number(text) : 1
}

export const pageUrl = (params: URLSearchParams, page: number) => {
  const next = new URLSearchParams(params)
  if (page === 1) next.delete(PARAM)
  else next.set(PARAM, String(page))
  return `?${next}`
}

// '1 paciente', '20 pacientes' or, when they do not fit in a page,
// '21 a 40 de 63 pacientes'.
export const formatCount = ({
  patients,
  total,
  page,
}: {
  patients: unknown[]
  total: number
  page: number
}) => {
  const label = total === 1 ? '1 paciente' : `${total} pacientes`
  if (total <= PATIENTS_PER_PAGE) return label

  const first = (page - 1) * PATIENTS_PER_PAGE + 1
  return `${first} a ${first + patients.length - 1} de ${label}`
}
