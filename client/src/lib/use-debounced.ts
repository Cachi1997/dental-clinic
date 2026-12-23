import { useEffect, useState } from 'react'

// Follows a value that changes often, once it has stopped changing.
export const useDebounced = <T>(value: T, delayMs = 300) => {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])

  return debounced
}
