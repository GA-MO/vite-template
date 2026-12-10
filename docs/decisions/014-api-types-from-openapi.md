# 014. API types from the backend's OpenAPI document

Date: 2026-12-10. Status: accepted.

## Context

The backends this template pairs with (bun-template and go-template) publish their contract as an
OpenAPI 3.1 document. Writing request and response types by hand next to it drifts the first time
the backend changes a field. Types alone are not enough either: AGENTS.md says external data is
`unknown` until a zod schema parses it.

## Decision

`bun run api:types <path or URL>` writes `src/shared/api/openapi.gen.ts` with
`openapi-typescript`. Pages call the API through `endpoint()` from `src/shared/api/endpoint.ts`:

```ts
export const listNotes = endpoint({ method: 'get', path: '/notes', response: notePageSchema })

await listNotes({ query: { limit: 20 }, signal })
```

- `method` and `path` only accept operations the document has.
- `path`, `query` and `body` are typed from the operation. A missing path parameter, a wrong
  query type or a missing required body field fails `tsc`.
- `response` is a zod schema. The compiler checks that it accepts every body the document
  allows for the success status (`[documented body] extends [z.input<schema>]`), so a field the
  backend makes optional, a new enum value or a type change fails `tsc` after the next
  `api:types`. The schema may ignore fields the page does not use, and may turn wire formats into
  domain types (an ISO string piped to a `Date`).
- At run time the call goes through `fetchJson`, so a body that breaks the schema still becomes a
  `RequestError` of kind `invalid-response` with the zod error as its cause, and pages keep using
  `describeRequestError`.
- Path parameters are percent-encoded; empty, `.` and `..` are refused before sending, as are
  non-finite numbers, objects and `null` in the query. These throw `EndpointInputError`.
- Requests go to `/backend/...`. `vite.config.ts` proxies that prefix to `API_URL`
  (`http://localhost:3000` when unset) in `dev` and `preview`. In production the host serves the
  same prefix. `/api/` stays free for the sample JSON in `public/api/`. When nothing answers at
  `API_URL`, Vite replies 502 and prints which URL it tried; `describeRequestError` words 502 and
  504 as "could not reach the server".
- `endpoint()` sends no auth headers yet. The first project with a protected endpoint adds a
  `headers` field to the call input (or one shared `getHeaders` in `endpoint.ts`), rather than a
  second way to call the API.

## Why a pinned devDependency and not `bunx`

`openapi-typescript` 7.13.0 declares `typescript ^5.x` as its peer. In this project `typescript`
resolves to TypeScript 6 (ADR 005), which still has the compiler API the generator uses. Measured
on 2026-12-10: the bun-template document generated with the project's TypeScript 6 and with
`bunx openapi-typescript@7.13.0` (outside the project, with a TypeScript 5 peer) gave
byte-identical output (`diff` exit 0).

| Option                   | Transitive versions                  | `bun audit` sees it | Needs network to run |
| ------------------------ | ------------------------------------ | ------------------- | -------------------- |
| devDependency (chosen)   | pinned in `bun.lock`, 7-day cooldown | yes                 | no                   |
| `bunx` with its own TS 5 | float on every cache miss            | no                  | yes, first run       |

The cost is 29 packages, 2.3 MB on disk (`du -sk` over the added `node_modules` folders), and
nothing in the browser bundle.

## Rejected

| Option                              | Why not                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------ |
| `openapi-fetch` next to `fetchJson` | a second way to call the API, a runtime dependency, and it does not validate   |
| Generate zod schemas from the spec  | a JSON Schema to zod generator to maintain, and no place for domain transforms |
| One `request(method, path, schema)` | the schema and operation pair repeats at every call site                       |

## Generated files

Every `*.gen.ts` file is skipped by oxlint, Prettier and the comment check in
`scripts/conventions.ts`, so the generator's JSDoc (field descriptions from the backend) stays
visible on hover. `tsc` still checks it.
