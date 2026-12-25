import type { ReactNode } from 'react'

// What is on screen when nobody has logged in.
export function AuthCard({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <title>{`${title} | Consultorio odontológico`}</title>
      <p className="mb-6 flex items-center justify-center gap-3 font-semibold">
        <img src="/favicon.svg" alt="" className="size-8" />
        Consultorio odontológico
      </p>
      <div className="rounded-lg border border-line bg-surface p-6">
        <h1 className="mb-5 text-2xl font-semibold">{title}</h1>
        {children}
      </div>
    </main>
  )
}
