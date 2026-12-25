import { useId, type ComponentProps } from 'react'

type FieldInfo = {
  label: string
  error?: string
  hint?: string
  // For a row of a table whose columns already say it. Screen readers still
  // read the label.
  hideLabel?: boolean
}

// For the few controls that are not one of these fields.
export const controlStyle =
  'rounded-md border border-muted bg-surface px-3 py-2 aria-invalid:border-danger disabled:opacity-60 pointer-coarse:py-3'

const describedBy = (id: string, error?: string, hint?: string) =>
  [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') ||
  undefined

// `required` only changes the label and aria-required. The schema validates,
// with messages in Spanish; the browser would block the submit with its own.
const controlProps = (
  id: string,
  {
    error,
    hint,
    required,
  }: Pick<FieldInfo, 'error' | 'hint'> & { required?: boolean },
) => ({
  id,
  'aria-required': required,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': describedBy(id, error, hint),
  className: `w-full ${controlStyle}`,
})

function FieldLabel({
  id,
  label,
  required,
  hideLabel,
}: Pick<FieldInfo, 'label' | 'hideLabel'> & {
  id: string
  required?: boolean
}) {
  return (
    <label
      htmlFor={id}
      className={hideLabel ? 'sr-only' : 'mb-1 block font-medium'}
    >
      {label}
      {!required && <span className="font-normal text-muted"> (opcional)</span>}
    </label>
  )
}

function FieldNotes({
  id,
  error,
  hint,
}: Pick<FieldInfo, 'error' | 'hint'> & { id: string }) {
  return (
    <>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </>
  )
}

// These fields are made to receive react-hook-form's register():
// {...register('name')}.
export function TextField({
  label,
  error,
  hint,
  required,
  hideLabel,
  ...input
}: ComponentProps<'input'> & FieldInfo) {
  const id = useId()
  return (
    <div>
      <FieldLabel
        id={id}
        label={label}
        required={required}
        hideLabel={hideLabel}
      />
      <input
        autoComplete="off"
        {...input}
        {...controlProps(id, { error, hint, required })}
      />
      <FieldNotes id={id} error={error} hint={hint} />
    </div>
  )
}

export function TextAreaField({
  label,
  error,
  hint,
  required,
  ...textarea
}: ComponentProps<'textarea'> & Omit<FieldInfo, 'hideLabel'>) {
  const id = useId()
  return (
    <div>
      <FieldLabel id={id} label={label} required={required} />
      <textarea
        rows={3}
        {...textarea}
        {...controlProps(id, { error, hint, required })}
      />
      <FieldNotes id={id} error={error} hint={hint} />
    </div>
  )
}

// The options are passed as children.
export function SelectField({
  label,
  error,
  hint,
  required,
  hideLabel,
  ...select
}: ComponentProps<'select'> & FieldInfo) {
  const id = useId()
  return (
    <div>
      <FieldLabel
        id={id}
        label={label}
        required={required}
        hideLabel={hideLabel}
      />
      <select {...select} {...controlProps(id, { error, hint, required })} />
      <FieldNotes id={id} error={error} hint={hint} />
    </div>
  )
}

export function CheckboxField({
  label,
  error,
  hint,
  ...input
}: ComponentProps<'input'> & Omit<FieldInfo, 'hideLabel'>) {
  const id = useId()
  return (
    <div>
      <label
        htmlFor={id}
        className="inline-flex items-center gap-2 font-medium pointer-coarse:gap-3 pointer-coarse:py-3"
      >
        <input
          {...input}
          type="checkbox"
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className="size-4 accent-brand pointer-coarse:size-6"
        />
        {label}
      </label>
      <FieldNotes id={id} error={error} hint={hint} />
    </div>
  )
}
