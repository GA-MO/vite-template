import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RequestError } from './fetchJson'
import { simulatePreview } from './preview'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('simulatePreview', () => {
  it('resolves the empty value after the simulated latency', async () => {
    const result = simulatePreview('empty', [], new AbortController().signal)
    await vi.runAllTimersAsync()
    await expect(result).resolves.toEqual([])
  })

  it('rejects with a network failure for the error state', async () => {
    const result = simulatePreview('error', [], new AbortController().signal)
    const settled = result.catch((error: unknown) => error)
    await vi.runAllTimersAsync()
    await expect(settled).resolves.toBeInstanceOf(RequestError)
  })

  it('rejects with HTTP 403 for the denied state', async () => {
    const settled = simulatePreview('denied', [], new AbortController().signal).catch(
      (error: unknown) => error
    )
    await vi.runAllTimersAsync()
    const error = await settled
    expect(error instanceof RequestError && error.failure).toEqual({ kind: 'http', status: 403 })
  })

  it('stays pending for the loading state until aborted', async () => {
    const controller = new AbortController()
    const settled = simulatePreview('loading', [], controller.signal).catch(
      (error: unknown) => error
    )
    await vi.advanceTimersByTimeAsync(60_000)
    controller.abort('left the page')
    await expect(settled).resolves.toBe('left the page')
  })

  it('rejects at once when the signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort('gone')
    await expect(simulatePreview('empty', [], controller.signal)).rejects.toBe('gone')
  })
})
