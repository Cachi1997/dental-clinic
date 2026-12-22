// Shared by <button> and by links that look like buttons.
const base =
  'inline-block cursor-pointer rounded-md px-4 py-2 font-medium disabled:cursor-default disabled:opacity-60'

export const primaryButton = `${base} bg-brand text-white hover:bg-brand-dark`
export const secondaryButton = `${base} border border-line bg-surface text-ink hover:bg-canvas`
