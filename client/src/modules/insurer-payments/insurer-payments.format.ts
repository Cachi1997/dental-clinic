import { toCents, type InsurerBalance } from '@dental-clinic/shared'
import { formatPrice } from '../../lib/price'

export const countItems = (count: number) =>
  count === 1 ? '1 trabajo' : `${count} trabajos`

// 'Debe $ 5.000 por 2 trabajos', and apart what it did not pay completely.
export const formatBalance = ({ waiting, disputed }: InsurerBalance) =>
  [
    waiting.count > 0 &&
      `Debe ${formatPrice(waiting.total)} por ${countItems(waiting.count)}`,
    disputed.count > 0 &&
      `${formatPrice(disputed.total)} en diferencias de ${countItems(disputed.count)}`,
  ]
    .filter(Boolean)
    .join(' · ')

export const sumAmounts = (amounts: number[]) =>
  toCents(amounts.reduce((total, amount) => total + amount, 0))
