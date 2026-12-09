import * as z from 'zod/mini'
import { RequestError } from './fetchJson'

export const previewStateSchema = z.enum(['loading', 'empty', 'error', 'denied'])
export type PreviewState = z.infer<typeof previewStateSchema>

const SIMULATED_LATENCY_MS = 1200

export function simulatePreview<T>(state: PreviewState, empty: T, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason)
      return
    }
    const settle = () => {
      if (state === 'empty') resolve(empty)
      else if (state === 'denied') reject(new RequestError({ kind: 'http', status: 403 }))
      else reject(new RequestError({ kind: 'network' }))
    }
    const timer = state === 'loading' ? undefined : setTimeout(settle, SIMULATED_LATENCY_MS)
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(signal.reason)
      },
      { once: true }
    )
  })
}
