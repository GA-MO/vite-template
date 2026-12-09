# 006. Server state lives in TanStack Query

Date: 2026-12-10. Status: accepted.

## Decision

Data that comes from a server is owned by **TanStack Query 5.108** (`@tanstack/react-query`).
There is no global store in the base.

- A route `loader` calls `context.queryClient.ensureQueryData(query)`, so the page does not
  render until the data is there and the router's `pendingComponent` shows the skeleton.
- The page reads the same query with `useSuspenseQuery(query)`. The loader warms the cache; the
  component never copies the data into `useState`, a store or a context.
- The query options live next to the route (`src/routes/-projects/projects.ts`,
  `projectsQuery`), so the key and the fetcher cannot drift apart.
- `errorComponent` resets the query error boundary and calls `router.invalidate()` to retry.

## Why

- Caching, deduplication, background refetch and retry are what a hand-written loader lacks.
  TanStack Router's loader alone refetches on every navigation and has no cache keyed by
  parameters.
- One owner per kind of state: server state in Query, URL state in search params, UI state in
  `useState`. A store that mirrors server data goes stale the moment the server changes.
- It is the integration TanStack Router documents and tests.

## Retry policy

`createQueryClient` in `src/shared/lib/queryClient.ts` retries once on a network failure or a
5xx, never on a 4xx, an invalid body or a bug in our code. Three blind retries (the library
default) would hold the error screen back by several seconds for an error that will not fix
itself.

## Size

10.1 kB gzip for the exports the template uses, measured with `bun build --minify` and
`gzip -9`, React external.

## Adding a client store later

Add one only for client state that several distant components edit (an editor document, a
multi-step wizard). Never put server responses in it.
