import { describe, expect, it } from 'vitest'
import { RequestError } from './fetchJson'
import { createQueryClient, MAX_RETRIES, shouldRetry } from './queryClient'

describe('shouldRetry', () => {
  it.each([
    ['a network failure', new RequestError({ kind: 'network' }), true],
    ['a 500', new RequestError({ kind: 'http', status: 500 }), true],
    ['a 503', new RequestError({ kind: 'http', status: 503 }), true],
    ['a 404', new RequestError({ kind: 'http', status: 404 }), false],
    ['a 401', new RequestError({ kind: 'http', status: 401 }), false],
    ['a body that failed the schema', new RequestError({ kind: 'invalid-response' }), false],
    ['a bug in our own code', new TypeError('x is undefined'), false],
    ['a thrown string', 'boom', false],
    ['an abort', new DOMException('aborted', 'AbortError'), false]
  ])('retries %s once: %s', (_, error, expected) => {
    expect(shouldRetry(0, error)).toBe(expected)
  })

  it('stops after the retry budget', () => {
    expect(shouldRetry(MAX_RETRIES, new RequestError({ kind: 'network' }))).toBe(false)
  })
})

describe('createQueryClient', () => {
  it('uses the retry policy for every query', () => {
    expect(createQueryClient().getDefaultOptions().queries?.retry).toBe(shouldRetry)
  })
})
