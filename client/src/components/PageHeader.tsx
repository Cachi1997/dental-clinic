import type { ReactNode } from 'react'
import { Link } from 'react-router'

type PageHeaderProps = {
  title: string
  // Link to the page above this one.
  back?: { to: string; label: string }
  // Buttons shown next to the title, such as "Nuevo paciente".
  actions?: ReactNode
}

export function PageHeader({ title, back, actions }: PageHeaderProps) {
  return (
    <div className="mb-6">
      {/* React moves <title> to the document head. */}
      <title>{`${title} | Consultorio odontológico`}</title>
      {back && (
        <Link
          to={back.to}
          className="mb-2 inline-block text-sm text-brand hover:underline pointer-coarse:-mt-3 pointer-coarse:mb-0 pointer-coarse:py-3.5 print:hidden"
        >
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="min-w-0 text-2xl font-semibold text-balance wrap-anywhere">
          {title}
        </h1>
        {actions && <div className="print:hidden">{actions}</div>}
      </div>
    </div>
  )
}
