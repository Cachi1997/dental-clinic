import { z } from 'zod'

export type Dentition = 'PERMANENT' | 'PRIMARY'

export type Tooth = { code: number; dentition: Dentition; name: string }

const PERMANENT = [
  'Incisivo central',
  'Incisivo lateral',
  'Canino',
  'Primer premolar',
  'Segundo premolar',
  'Primer molar',
  'Segundo molar',
  'Tercer molar',
]
const PRIMARY = [
  'Incisivo central',
  'Incisivo lateral',
  'Canino',
  'Primer molar',
  'Segundo molar',
]

// From the point of view of the patient, clockwise for who looks at them.
const QUADRANTS = [
  'superior derecho',
  'superior izquierdo',
  'inferior izquierdo',
  'inferior derecho',
]

const teethOf = (dentition: Dentition, names: string[], first: number) =>
  QUADRANTS.flatMap((quadrant, index) =>
    names.map((name, position) => ({
      code: (first + index) * 10 + position + 1,
      dentition,
      name: `${name} ${quadrant}`,
    })),
  )

// The 52 teeth with their FDI codes: the first digit is the quadrant (from 1 to
// 4, and from 5 to 8 for primary teeth) and the second one counts from the
// middle of the mouth. The table of the database has the same ones.
export const teeth: Tooth[] = [
  ...teethOf('PERMANENT', PERMANENT, 1),
  ...teethOf('PRIMARY', PRIMARY, 5),
]

const INVALID_TOOTH = 'Elegí una pieza válida'

export const toothCodeSchema = z
  .int(INVALID_TOOTH)
  .refine((code) => teeth.some((tooth) => tooth.code === code), INVALID_TOOTH)
