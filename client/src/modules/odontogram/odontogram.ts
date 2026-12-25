import {
  clinicDate,
  teeth,
  toothSurfaces,
  type Dentition,
  type SurfaceCondition,
  type ToothCondition,
  type ToothRecord,
  type ToothSurface,
} from '@dental-clinic/shared'

export type ToothState = Pick<ToothRecord, 'condition' | 'surfaces'>

export const healthySurfaces: ToothState['surfaces'] = {
  buccal: 'HEALTHY',
  lingual: 'HEALTHY',
  mesial: 'HEALTHY',
  distal: 'HEALTHY',
  occlusal: 'HEALTHY',
}

export const conditionLabels: Record<ToothCondition, string> = {
  NATURAL: 'Natural',
  CROWN: 'Corona',
  IMPLANT: 'Implante',
  IMPLANT_CROWN: 'Implante con corona',
  MISSING: 'Ausente',
}

export const surfaceConditionLabels: Record<SurfaceCondition, string> = {
  HEALTHY: 'Sana',
  CARIES: 'Caries',
  FILLED: 'Obturada',
}

const quadrantOf = (code: number) => Math.floor(code / 10)
const isUpper = (code: number) => [1, 2, 5, 6].includes(quadrantOf(code))
// The right side of the patient, which is on the left of the drawing.
const isRight = (code: number) => [1, 4, 5, 8].includes(quadrantOf(code))

// Dentists use another name for two of the surfaces, depending on the tooth.
export const surfaceLabel = (surface: ToothSurface, code: number) => {
  switch (surface) {
    case 'buccal':
      return 'Vestibular'
    case 'lingual':
      return isUpper(code) ? 'Palatina' : 'Lingual'
    case 'mesial':
      return 'Mesial'
    case 'distal':
      return 'Distal'
    case 'occlusal':
      return code % 10 <= 3 ? 'Incisal' : 'Oclusal'
  }
}

export type SurfacePosition = 'top' | 'bottom' | 'left' | 'right' | 'center'

// Where each surface is in the drawing. Buccal faces out of the mouth, and
// mesial faces the middle of it.
export const surfacePositions = (
  code: number,
): Record<ToothSurface, SurfacePosition> => ({
  buccal: isUpper(code) ? 'top' : 'bottom',
  lingual: isUpper(code) ? 'bottom' : 'top',
  mesial: isRight(code) ? 'right' : 'left',
  distal: isRight(code) ? 'left' : 'right',
  occlusal: 'center',
})

export type Quadrant = { label: string; codes: number[] }

const quadrantLabels = [
  'Superior derecho',
  'Superior izquierdo',
  'Inferior izquierdo',
  'Inferior derecho',
]

const quadrant = (digit: number): Quadrant => {
  const codes = Array.from(
    { length: digit <= 4 ? 8 : 5 },
    (_, index) => digit * 10 + index + 1,
  )
  return {
    label: quadrantLabels[(digit - 1) % 4]!,
    // They count from the middle of the mouth.
    codes: isRight(digit * 10) ? codes.reverse() : codes,
  }
}

export type DentitionView = Dentition | 'BOTH'

// By pairs: the right side of the patient and then the left one, from the top
// of the mouth to the bottom.
export const quadrantsOf = (view: DentitionView): Quadrant[] => {
  const digits = {
    PERMANENT: [1, 2, 4, 3],
    PRIMARY: [5, 6, 8, 7],
    BOTH: [1, 2, 5, 6, 8, 7, 4, 3],
  }
  return digits[view].map(quadrant)
}

const birthday = (birthDate: string, age: number) =>
  `${Number(birthDate.slice(0, 4)) + age}${birthDate.slice(4)}`

// The teeth that a patient usually has: the primary ones fall out between 6 and
// 12 years old. Without a date of birth, it is an adult.
export const usualDentition = (
  birthDate: string | null,
  today: string,
): DentitionView => {
  if (birthDate === null || today >= birthday(birthDate, 13)) return 'PERMANENT'
  return today >= birthday(birthDate, 6) ? 'BOTH' : 'PRIMARY'
}

// The usual ones, or all of them when there are marks in others.
export const dentitionToShow = (
  birthDate: string | null,
  today: string,
  records: ToothRecord[],
): DentitionView => {
  const usual = usualDentition(birthDate, today)
  const fits = records.every(
    ({ toothCode }) =>
      teeth.find(({ code }) => code === toothCode)?.dentition === usual,
  )
  return fits ? usual : 'BOTH'
}

// What each practitioner marked in each day, from the first one.
export const examsOf = (records: ToothRecord[]) => {
  const exams = new Map<string, ToothRecord[]>()
  // The API sends the last record first.
  for (const record of records.toReversed()) {
    const key = `${clinicDate(record.recordedAt)} ${record.practitioner.id}`
    exams.set(key, [...(exams.get(key) ?? []), record])
  }
  return [...exams.values()]
}

// How each tooth is now. The API sends the last record first.
export const latestRecords = (records: ToothRecord[]) => {
  const latest = new Map<number, ToothRecord>()
  for (const record of records) {
    if (!latest.has(record.toothCode)) latest.set(record.toothCode, record)
  }
  return latest
}

// The days with marks before the last one, from the newest: the last one shows
// the same as now.
export const pastDays = (records: ToothRecord[]) =>
  [...new Set(records.map(({ recordedAt }) => clinicDate(recordedAt)))].slice(1)

// What was known at the end of a 'YYYY-MM-DD' day.
export const recordsUntil = (records: ToothRecord[], day: string) =>
  records.filter(({ recordedAt }) => clinicDate(recordedAt) <= day)

export const isHealthy = ({ condition, surfaces }: ToothState) =>
  condition === 'NATURAL' &&
  toothSurfaces.every((surface) => surfaces[surface] === 'HEALTHY')

const listFormat = new Intl.ListFormat('es-AR')

// 'Caries en mesial y oclusal. Obturada en distal.'
export const describeTooth = (code: number, state?: ToothState) => {
  if (!state) return 'Sin revisar'
  if (state.condition !== 'NATURAL') return conditionLabels[state.condition]
  if (isHealthy(state)) return 'Sana'

  return (['CARIES', 'FILLED'] as const)
    .map((condition) => {
      const names = toothSurfaces
        .filter((surface) => state.surfaces[surface] === condition)
        .map((surface) => surfaceLabel(surface, code).toLowerCase())
      return names.length > 0
        ? `${surfaceConditionLabels[condition]} en ${listFormat.format(names)}.`
        : ''
    })
    .filter(Boolean)
    .join(' ')
}
