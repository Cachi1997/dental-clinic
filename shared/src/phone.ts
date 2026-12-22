import { z } from 'zod'
import { requiredText } from './common'

// Area code + number, always 10 digits: 11 5555 6666, 351 555 6666.
const nationalNumber = /^(11|[23]\d)\d{8}$/

// The local way to write a mobile: "15" between the area code and the number.
const withFifteen = /^(?=\d{12}$)(11|[23]\d{2,3})15(\d+)$/

// Returns the phone as +5491155556666 (mobile) or +541155556666 (landline), or
// null when it is not a full number. Area codes do not tell a mobile from a
// landline, so it depends on how the number is written:
// - 011 4444-5555, with 0 and without 15, is how a landline is dialed.
// - 11 5555-6666 is taken as a mobile, which is what most patients give.
export const normalizePhone = (text: string): string | null => {
  const phone = text.replace(/[\s().-]/g, '')
  if (!/^\+?\d+$/.test(phone)) return null

  if (phone.startsWith('+') && !phone.startsWith('+54')) {
    return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : null
  }

  // No Argentine area code starts with 5, so 54 can only be the country code.
  const hasCountryCode = /^\+?54/.test(phone)
  const local = phone.replace(/^\+?54/, '')
  const hasNine = /^9\d{10}$/.test(local)
  const hasZero = local.startsWith('0')
  const hasFifteen = withFifteen.test(local.replace(/^0/, ''))

  const national = local.replace(/^[09]/, '').replace(withFifteen, '$1$2')
  if (!nationalNumber.test(national)) return null

  const isMobile = hasNine || hasFifteen || !(hasCountryCode || hasZero)
  return `+54${isMobile ? '9' : ''}${national}`
}

export const requiredPhone = requiredText(
  'El teléfono es obligatorio',
).transform((value, context) => {
  const phone = normalizePhone(value)
  if (phone) return phone

  context.addIssue({
    code: 'custom',
    message: 'Escribí el teléfono completo, con el código de área',
  })
  return z.NEVER
})
