import { Pool, type PoolClient } from 'pg'
import { currentUserId } from './current-user'

type Callback = (
  error: Error | undefined,
  client: PoolClient | undefined,
  release: (error?: Error | boolean) => void,
) => void

// Tells the database who is using each connection. The triggers of audit_logs
// read it. Every query and transaction asks for its connection here.
export class AuditedPool extends Pool {
  // The connections are shared, so what each one was told has to be remembered.
  private readonly users = new WeakMap<PoolClient, string>()

  override connect(): Promise<PoolClient>
  override connect(callback: Callback): void
  override connect(callback?: Callback): Promise<PoolClient> | void {
    // Has to be read here: a connection that was waited for can come from the
    // request that released it.
    const client = this.connectAs(String(currentUserId() ?? ''))
    if (!callback) return client
    client.then(
      (ready) => callback(undefined, ready, ready.release.bind(ready)),
      (error: Error) => callback(error, undefined, () => {}),
    )
  }

  private async connectAs(userId: string) {
    const client = await super.connect()
    if (this.users.get(client) === userId) return client
    try {
      await client.query("SELECT set_config('app.user_id', $1, false)", [
        userId,
      ])
    } catch (error) {
      client.release(true)
      throw error
    }
    this.users.set(client, userId)
    return client
  }
}
