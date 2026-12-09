import { QueryClient } from '@tanstack/react-query'
import { RequestError } from './fetchJson'

export const MAX_RETRIES = 1

export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) return false
  if (!(error instanceof RequestError)) return false
  switch (error.failure.kind) {
    case 'network':
      return true
    case 'http':
      return error.failure.status >= 500
    case 'invalid-response':
      return false
  }
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry, staleTime: 30_000 }
    }
  })
}
