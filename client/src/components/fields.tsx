import { useId, type ComponentProps } from 'react'

type FieldProps = ComponentProps<'input'> & {
  label: string
  error?: string
  hint?: string
}

const describedBy = (id: string, error?: string, hint?: string) =>
  [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') ||
  undefined

function FieldNotes({
  id,
  error,
  hint,
}: Pick<FieldProps, 'error' | 'hint'> & { id: string }) {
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

// Made to receive react-hook-form's register(): {...register('name')}.
export function TextField({ label, error, hint, ...input }: FieldProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
        {!input.required && (
          <span className="font-normal text-muted"> (opcional)</span>
        )}
      </label>
      <input
        autoComplete="off"
        {...input}
        // The schema validates, with messages in Spanish. The browser would
        // block the submit first with its own.
        required={undefined}
        aria-required={input.required}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className="w-full rounded-md border border-muted bg-surface px-3 py-2 aria-invalid:border-danger"
      />
      <FieldNotes id={id} error={error} hint={hint} />
    </div>
  )
}

export function CheckboxField({ label, error, hint, ...input }: FieldProps) {
  const id = useId()
  return (
    <div>
      <label
        htmlFor={id}
        className="inline-flex items-center gap-2 font-medium"
      >
        <input
          {...input}
          type="checkbox"
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className="size-4 accent-brand"
        />
        {label}
      </label>
      <FieldNotes id={id} error={error} hint={hint} />
    </div>
  )
}
