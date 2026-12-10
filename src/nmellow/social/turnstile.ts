import type { ChallengeAction } from './accountClient'

export type Turnstile = {
  render(container: HTMLElement, options: {
    sitekey: string
    action: ChallengeAction
    execution: 'execute'
    appearance: 'interaction-only'
    size: 'flexible' | 'compact'
    theme: 'light' | 'dark'
    retry: 'never'
    'refresh-expired': 'never'
    'refresh-timeout': 'never'
    'response-field': false
    callback: (token: string) => void
    'error-callback': () => void
    'expired-callback': () => void
    'timeout-callback': () => void
    'unsupported-callback': () => void
  }): string
  execute(container: HTMLElement): void
  remove(widgetId: string): void
  ready(callback: () => void): void
}

export async function freshChallenge(
  api: Turnstile, container: HTMLElement, siteKey: string, action: ChallengeAction, theme: 'light' | 'dark', signal: AbortSignal,
) {
  let widget: string | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let onAbort: (() => void) | undefined
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = () => reject(new Error('Turnstile challenge did not complete.'))
      if (signal.aborted) return fail()
      onAbort = fail
      signal.addEventListener('abort', onAbort, { once: true })
      timer = setTimeout(fail, 120_000)
      widget = api.render(container, {
        sitekey: siteKey, action, execution: 'execute', appearance: 'interaction-only',
        size: container.clientWidth < 300 ? 'compact' : 'flexible',
        theme,
        retry: 'never', 'refresh-expired': 'never', 'refresh-timeout': 'never', 'response-field': false,
        callback: token => {
          if (typeof token !== 'string' || !token || token.length > 2048) return fail()
          resolve(token)
        },
        'error-callback': fail, 'expired-callback': fail, 'timeout-callback': fail, 'unsupported-callback': fail,
      })
      if (!widget) return fail()
      api.execute(container)
    })
  } finally {
    clearTimeout(timer)
    if (onAbort) signal.removeEventListener('abort', onAbort)
    if (widget) {
      try { api.remove(widget) } catch { /* The widget may already have been removed on navigation. */ }
    }
  }
}
