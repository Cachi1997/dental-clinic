// On a touch screen (pointer-coarse), everything that is pressed is about 48 px
// high: the tablets next to the chairs are used with gloves.

// Shared by <button> and by links that look like buttons.
const base =
  'inline-block cursor-pointer rounded-md px-4 py-2 font-medium disabled:cursor-default disabled:opacity-60 pointer-coarse:px-5 pointer-coarse:py-3'

export const primaryButton = `${base} bg-brand text-white hover:bg-brand-dark`
export const secondaryButton = `${base} border border-line bg-surface text-ink hover:bg-canvas`

// For what they say about a visit: that the patient came, or did not.
export const successButton = `${base} border border-success/40 bg-success-soft text-success hover:border-success`
export const dangerButton = `${base} border border-danger/40 bg-danger-soft text-danger hover:border-danger`

// For the actions of each item of a list, where a box would be too much.
export const textButton =
  'cursor-pointer rounded-sm py-1 text-sm font-medium text-brand hover:underline disabled:cursor-default disabled:opacity-60 pointer-coarse:inline-block pointer-coarse:min-w-12 pointer-coarse:py-3.5'

// Makes a link that is alone in its line easier to press, without moving what
// is around it.
export const touchArea =
  'pointer-coarse:-my-3 pointer-coarse:inline-block pointer-coarse:py-3'
