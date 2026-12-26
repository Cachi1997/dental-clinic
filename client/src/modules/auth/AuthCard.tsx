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
    <main className="flex min-h-dvh flex-col items-center justify-center bg-linear-to-br from-brand-dark to-tone-1 px-4 py-10">
      <title>{`${title} | Consultorio odontológico`}</title>
      <p className="mb-6 flex items-center justify-center gap-3 text-lg font-semibold text-white">
        <img
          src="/favicon.svg"
          alt=""
          className="size-9 rounded-lg ring-1 ring-white/40"
        />
        Consultorio odontológico
      </p>
      <div className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl">
        <h1 className="mb-5 text-2xl font-semibold">{title}</h1>
        {children}
      </div>
    </main>
  )
}
