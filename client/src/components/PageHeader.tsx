import type { ReactNode } from 'react'

type PageHeaderProps = {
  title: string
  // Buttons shown next to the title, such as "Nuevo paciente".
  actions?: ReactNode
}

export function PageHeader({ title, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      {/* React moves <title> to the document head. */}
      <title>{`${title} | Consultorio odontológico`}</title>
      <h1 className="text-2xl font-semibold text-balance">{title}</h1>
      {actions}
    </div>
  )
}
