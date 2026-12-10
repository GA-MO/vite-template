---
name: connect-api
description: Connect a REST endpoint with endpoint() or fetchJson, a zod/mini schema and TanStack Query queryOptions, with tests for bad payloads. Use when asked to load data from an API, generate API types from an openapi.json, replace sample JSON with a real endpoint, or add a mutation.
---

# Connect an API

1. Ask for the endpoint's OpenAPI document or a real response. Never guess the shape.
   - The backend has an OpenAPI document (bun-template serves it at `/openapi/json`, go-template
     at `/openapi.json`): run `bun run api:types <path or URL>`. It writes
     `src/shared/api/openapi.gen.ts`. Commit it. Run it again whenever the API changes, then
     `bun run typecheck` lists every endpoint whose schema no longer fits.
   - No document and no backend yet: put a sample in `public/api/<name>.json` with real-looking
     values and one very long value, and use `fetchJson` until the backend exists.
2. Write the schema in the route's `-folder` (or `features/<name>/`) with `zod/mini`, as
   `src/routes/-projects/projects.ts` does:
   - `import * as z from 'zod/mini'`, checks through `.check(...)`.
   - Turn wire formats into domain types at the boundary (`z.iso.date()` piped to a `Date`).
   - Export `type X = z.output<typeof xSchema>`; never write the type by hand.
3. With an OpenAPI document, define the call once with `endpoint()` from
   `src/shared/api/endpoint.ts`, as `src/routes/-notes/notes.ts` does:
   `endpoint({ method: 'get', path: '/notes', response: notePageSchema })`. Call it with
   `{ path, query, body, signal }`, all typed from the document. `tsc` fails when the schema
   rejects a body the document allows, so a backend change shows up after `api:types`. It sends
   to `/backend/...`, which `vite.config.ts` proxies to `API_URL` (default
   `http://localhost:3000`). Without a document, fetch through `fetchJson(url, schema, { signal })`
   from `src/shared/lib/fetchJson.ts`. Both throw `RequestError` with a typed `failure` (network,
   http status, invalid payload). No axios, no bare `fetch` in components.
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
