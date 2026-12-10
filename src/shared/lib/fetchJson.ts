import * as z from 'zod/mini'

export type RequestFailure =
  { kind: 'network' } | { kind: 'http'; status: number } | { kind: 'invalid-response' }

export class RequestError extends Error {
  readonly failure: RequestFailure

  constructor(failure: RequestFailure, options?: ErrorOptions) {
    super(failure.kind === 'http' ? `HTTP ${failure.status}` : failure.kind, options)
    this.name = 'RequestError'
    this.failure = failure
  }
}

export async function fetchJson<Schema extends z.core.$ZodType>(
  url: string,
  schema: Schema,
  init?: RequestInit
): Promise<z.output<Schema>> {
  const response = await fetch(url, init).catch((cause: unknown) => {
    throw failUnlessAborted(cause, init, { kind: 'network' })
  })
  if (!response.ok) throw new RequestError({ kind: 'http', status: response.status })

  const body: unknown =
    response.status === 204
      ? undefined
      : await response.json().catch((cause: unknown) => {
          throw failUnlessAborted(cause, init, { kind: 'invalid-response' })
        })
  const parsed = z.safeParse(schema, body)
  if (!parsed.success) throw new RequestError({ kind: 'invalid-response' }, { cause: parsed.error })
  return parsed.data
}

function failUnlessAborted(
  cause: unknown,
  init: RequestInit | undefined,
  failure: RequestFailure
): Error {
  if (init?.signal?.aborted && cause instanceof Error) return cause
  return new RequestError(failure, { cause })
}

export function isAccessDenied(error: unknown): boolean {
  return (
    error instanceof RequestError &&
    error.failure.kind === 'http' &&
    (error.failure.status === 401 || error.failure.status === 403)
  )
}

export function describeRequestError(error: unknown): string {
  if (!(error instanceof RequestError)) return 'Something went wrong on this page. Try again.'
  const { failure } = error
  switch (failure.kind) {
    case 'network':
      return 'We could not reach the server. Check your connection and try again.'
    case 'invalid-response':
      return 'The server sent data this page does not understand. Try again, and tell the team if it keeps happening.'
    case 'http':
      if (failure.status === 502 || failure.status === 504)
        return 'We could not reach the server. It is not answering right now; try again in a moment.'
      if (failure.status >= 500) return 'The server ran into a problem. Try again in a moment.'
      if (failure.status === 404) return 'This data no longer exists or has moved.'
      if (failure.status === 401 || failure.status === 403)
        return 'You do not have access to this data. Sign in again or ask an admin for access.'
      return `The server turned this request down (error ${failure.status}). Try again.`
  }
}
