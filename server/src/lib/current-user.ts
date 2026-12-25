import { AsyncLocalStorage } from 'node:async_hooks'

// Follows a request through all its awaits, so the services do not have to pass
// the user from one function to the next.
const storage = new AsyncLocalStorage<number>()

export const runAsUser = (userId: number, run: () => void) =>
  storage.run(userId, run)

export const currentUserId = () => storage.getStore() ?? null
