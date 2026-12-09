---
name: connect-api
description: Connect a REST endpoint with fetchJson, a zod/mini schema and TanStack Query queryOptions, with tests for bad payloads. Use when asked to load data from an API, replace sample JSON with a real endpoint, or add a mutation.
---

# Connect an API

1. Ask for the endpoint's OpenAPI schema or a real response. Never guess the shape. If the
   backend is not ready, put a sample in `public/api/<name>.json` with real-looking values and
   one very long value.
2. Write the schema in the route's `-folder` (or `features/<name>/`) with `zod/mini`, as
   `src/routes/-projects/projects.ts` does:
   - `import * as z from 'zod/mini'`, checks through `.check(...)`.
   - Turn wire formats into domain types at the boundary (`z.iso.date()` piped to a `Date`).
   - Export `type X = z.output<typeof xSchema>`; never write the type by hand.
3. Fetch only through `fetchJson(url, schema, { signal })` from `src/shared/lib/fetchJson.ts`.
   It throws `RequestError` with a typed `failure` (network, http status, invalid payload).
   No axios, no bare `fetch` in components.
4. Wrap it in `queryOptions({ queryKey: ['name', ...params], queryFn: ({ signal }) => ... })`.
   The key holds every input the request depends on.
5. Mutations: `useMutation` with `onSuccess: () => queryClient.invalidateQueries({ queryKey })`.
   Drive the button with the mutation's `isPending`, show `describeRequestError(error)` on
   failure. Never copy the response into `useState`.
6. Retries are set once in `src/shared/lib/queryClient.ts` (one retry, network and 5xx only).
   Do not override them per query without a reason in an ADR.
7. Test the schema with the inputs a careless backend sends: missing field, wrong type, empty
   string, duplicate ids, out-of-range numbers, malformed dates. Each must fail with a message,
   not pass with a wrong value. See `projects.test.ts`.
8. Check: `bun run typecheck && bun run lint && bun run test`, then `ui-check` with the API
   blocked to see the error state and Retry.
