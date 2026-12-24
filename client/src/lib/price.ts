const format = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  trailingZeroDisplay: 'stripIfInteger',
})

// 25000 as '$ 25.000', and 25000.5 as '$ 25.000,50'.
export const formatPrice = (price: number) => format.format(price)

// With points every three digits, or without them. The decimals go after a
// comma, or after a point when there are one or two.
const WITH_POINTS = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/
const PLAIN = /^\d+([.,]\d{1,2})?$/

// What somebody writes in a price field, as a number. In Argentina '25.000' is
// twenty-five thousand, but Number() would read it as twenty-five. NaN when it
// is not a price.
export const parsePrice = (value: string | number) => {
  const text = String(value).replace(/[$\s]/g, '')
  if (WITH_POINTS.test(text)) {
    return Number(text.replaceAll('.', '').replace(',', '.'))
  }
  return PLAIN.test(text) ? Number(text.replace(',', '.')) : NaN
}
