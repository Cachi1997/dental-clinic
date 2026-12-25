const MAX_FAILURES = 5
const WAIT_MS = 60_000

// Slows down whoever tries many passwords. It is kept in memory: the clinic has
// a single server, and restarting it only forgives the failures.
const failures = new Map<string, { count: number; until: number }>()

const forgetOld = () => {
  const now = Date.now()
  for (const [username, { until }] of failures) {
    if (until <= now) failures.delete(username)
  }
}

export const mustWait = (username: string) => {
  forgetOld()
  return (failures.get(username)?.count ?? 0) >= MAX_FAILURES
}

export const addFailure = (username: string) => {
  const count = (failures.get(username)?.count ?? 0) + 1
  failures.set(username, { count, until: Date.now() + WAIT_MS })
}

export const clearFailures = (username: string) => failures.delete(username)
