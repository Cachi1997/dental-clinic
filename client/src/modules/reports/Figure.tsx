import type { ReactNode } from 'react'

type FigureProps = { label: string; value: ReactNode; children: ReactNode }

// A number that stands out, inside a <dl>.
export function Figure({ label, value, children }: FigureProps) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd>
        <p className="my-1 text-2xl font-semibold wrap-anywhere">{value}</p>
        <p className="text-sm text-muted">{children}</p>
      </dd>
    </div>
  )
}
