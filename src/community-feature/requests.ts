export const COMMUNITY_READ_TIMEOUT_MS = 15_000

export class CommunityReadCancelled extends Error {
  constructor() { super('Community read cancelled.'); this.name = 'CommunityReadCancelled' }
}
export class CommunityReadTimeout extends Error {
  constructor() {
    super('Loading communities timed out. Please try again.')
    this.name = 'CommunityReadTimeout'
  }
}

type Flight = { key: string; controller: AbortController; promise: Promise<unknown> }

/** One in-flight read per mounted feature. No shared account-data cache.
 * Cancellation/deadlines settle even if a transport ignores AbortSignal.
 */
export class CommunityReads {
  private current?: Flight
  constructor(private timeout = COMMUNITY_READ_TIMEOUT_MS) {}

  run<T>(key: string, load: (signal: AbortSignal) => Promise<T>, force = false): Promise<T> {
    if (!force && this.current?.key === key) return this.current.promise as Promise<T>
    this.cancel()
    const controller = new AbortController()
    const promise = new Promise<T>((resolve, reject) => {
      let settled = false
      const finish = (complete: () => void) => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        controller.signal.removeEventListener('abort', aborted)
        if (this.current?.controller === controller) this.current = undefined
        complete()
      }
      const aborted = () => finish(() => reject(new CommunityReadCancelled()))
      const timer = setTimeout(() => {
        finish(() => reject(new CommunityReadTimeout()))
        controller.abort()
      }, this.timeout)
      controller.signal.addEventListener('abort', aborted, { once: true })
      // React's development setup/cleanup/setup cycle can cancel before a GET
      // starts, rather than sending a duplicate request just to ignore its result.
      queueMicrotask(() => {
        if (controller.signal.aborted) return
        Promise.resolve().then(() => {
          if (controller.signal.aborted) throw new CommunityReadCancelled()
          return load(controller.signal)
        }).then(
          value => finish(() => resolve(value)),
          error => finish(() => reject(error)),
        )
      })
    })
    this.current = { key, controller, promise }
    return promise
  }

  cancel() {
    const previous = this.current
    this.current = undefined
    previous?.controller.abort()
  }
}
