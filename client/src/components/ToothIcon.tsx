import type { LucideProps } from 'lucide-react'

// Lucide has no teeth, so this one is drawn as its icons are.
export function ToothIcon({ size = 24, ...props }: LucideProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M12 5.500C10.300 4.300 9 3.500 7.300 3.500 4.600 3.500 3 5.600 3 8.300c0 2.300 1 3.700 1.500 5.600.6 2.200.5 6.600 2.700 6.600 2.500 0 1.700-6 4.800-6s2.300 6 4.800 6c2.200 0 2.100-4.400 2.700-6.600.5-1.900 1.500-3.300 1.500-5.600 0-2.700-1.600-4.800-4.300-4.800-1.700 0-3 .8-4.700 2z" />
    </svg>
  )
}
