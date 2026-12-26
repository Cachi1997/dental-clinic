type AvatarProps = {
  person: { firstName: string; lastName: string }
  className?: string
}

// The initials of somebody. Their name is always next to it.
export function Avatar({
  person,
  className = 'bg-brand-soft text-brand-dark',
}: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold uppercase ${className}`}
    >
      {person.firstName.charAt(0)}
      {person.lastName.charAt(0)}
    </span>
  )
}
