import * as z from 'zod/mini'
import { RequestError } from './fetchJson'

export const previewStateSchema = z.enum(['loading', 'empty', 'error', 'denied'])
export type PreviewState = z.infer<typeof previewStateSchema>

const SIMULATED_LATENCY_MS = 1200

export function simulatePreview<T>(state: PreviewState, empty: T, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortReason(signal))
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
        reject(abortReason(signal))
      },
      { once: true }
    )
  })
}

function abortReason(signal: AbortSignal): Error {
  const reason: unknown = signal.reason
  return reason instanceof Error
    ? reason
    : new DOMException('The request was aborted', 'AbortError')
}
