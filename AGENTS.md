# AGENTS.md

This repository is a starter for React apps. A new project is a copy of it, so every rule here is
the new project's rule on day one. Keep it neutral: English only, no client names, URLs or
environment files.

Rules a tool can check are not written here. The tools fail the build instead: `tsconfig`
(strict), `oxlint` (no `any`, no `as`, no `!`, floating promises, React Compiler rules) and
`scripts/conventions.test.ts` (no comments, no arbitrary or unknown Tailwind classes, import
boundaries, banned packages). [ADR 013](docs/decisions/013-checks-are-tests.md) lists every check.
When you catch yourself writing the same rule twice, add a check instead.

## Commands

```sh
bun run dev             # app on :5173, another port with: bun run dev --port 4102
bun run storybook       # components on :6006
bun run typecheck       # tsc 7
bun run lint            # oxlint --type-aware + prettier --check
bun run test            # unit tests + every story in Chrome (a11y, contrast, play)
bun run test:smoke      # clean copy: install, every check, build, preview, compiler output
bun run api:types <path or URL>  # types for the backend API from its openapi.json
bun run verify start    # serve the app for a check; then verify shot <path>, verify stop
bun run check:latest    # fails when a dependency is behind its latest major
bun run audit           # known vulnerabilities in the lockfile
```

Before saying a change is done, run `typecheck`, `lint` and `test`. All three must be clean.

## Map

```
src/
  routes/               TanStack Router file routes (autoCodeSplitting)
    index.tsx           route + page + its states in one file
    -projects/          route-only code: schema, query, pure logic, tests
  features/<name>/      a slice used by several routes; others import only its index.ts
  shared/ui/<Name>/     components with a second user, each with <Name>.stories.tsx
  shared/lib/           framework-free helpers with a second user
  shared/api/           endpoint() and openapi.gen.ts, written by bun run api:types
  router.ts             createAppRouter: route tree, query context, pending timing
  theme.css             the theme: knobs on :root, semantic tokens in @theme
  styles.css            Tailwind import and the few custom utilities
public/api/             sample JSON served in dev and preview
scripts/                checks run by Bun and Vitest
docs/design.md          what the frontend adds to the product's main design doc
docs/decisions/         one ADR per choice, with evidence
.claude/skills/         recipes for recurring tasks
```

- Colocate first. Code used by one route lives in a `-folder` next to it. Move it to `shared/`
  when a second route uses it, or to `features/<name>/` when a slice outgrows one route
  ([ADR 011](docs/decisions/011-structure.md)).
- `src/routeTree.gen.ts`, `src/shared/api/openapi.gen.ts` and `bun.lock` are generated. Never edit
  them by hand.
- A change to a flow, entity or boundary updates `docs/design.md` in the same commit.
- `src/routes/index.tsx` is a placeholder. When someone asks for "a system to track our assets",
  build it at `/` and let it replace the example page.

## Recipes

| Task                                         | Skill                                   |
| -------------------------------------------- | --------------------------------------- |
| New component with stories                   | `.claude/skills/new-component/SKILL.md` |
| New page and route                           | `.claude/skills/add-route/SKILL.md`     |
| Connect an API with zod and TanStack Query   | `.claude/skills/connect-api/SKILL.md`   |
| Call a backend that has an OpenAPI document  | `.claude/skills/connect-api/SKILL.md`   |
| Add an approved library (form, chart, toast) | `.claude/skills/add-lib/SKILL.md`       |
| Run the app, open a page or state, evidence  | `.claude/skills/verify/SKILL.md`        |
| Look at the real screen after a UI change    | `.claude/skills/ui-check/SKILL.md`      |

## Talk to the person in their terms

A designer says "this card feels cramped" or "add a page". Reply in plain language: what changed
and where to look. Never ask them where a file goes or which prop to use; decide with these rules.
Ask visually ("tighter or further apart?"), not technically ("gap-2 or gap-3?"). A developer says
"split the component" or "fix the type". Reply technically.

## Components

- Reuse before you write. Run `bun run storybook` and look at `src/shared/ui` first.
- One component configured by props: `<Select label options value error />`. No compound
  components, no UI kit. Base UI (`@base-ui/react`) is the primitive inside, never the API callers
  see ([ADR 007](docs/decisions/007-base-ui-primitives.md)).
- Variants are maps from a union key to classes (`VARIANT_CLASS[variant]`). States that cannot
  coexist are one discriminated union prop (`state={{ kind: 'error', ... }}`), never booleans.
- Style with semantic tokens only: `bg-surface`, `text-fg-muted`, `bg-accent`, `rounded-control`.
  Need a value the theme lacks? Add a semantic token to `src/theme.css`
  ([ADR 009](docs/decisions/009-theme.md)).
- Every component ships a story per state a user can see (default, loading, empty, error,
  disabled, long text) and a `play` test for behaviour.
- Optional props callers may pass as `undefined` are typed `?: T | undefined`.
- Named exports. Props interface `<Component>Props`.

## Data

- Server state lives in TanStack Query, never copied into `useState` or a store
  ([ADR 006](docs/decisions/006-server-state-in-tanstack-query.md)).
- External data is `unknown` until a zod schema parses it: `fetchJson(url, schema, init)` from
  `src/shared/lib/fetchJson.ts`. Schemas use `zod/mini`.
- A backend with an OpenAPI document is called through `endpoint()` from `src/shared/api`, never
  a hand-built URL ([ADR 014](docs/decisions/014-api-types-from-openapi.md)).
- A route's loader calls `context.queryClient.ensureQueryData(query)`, and the page calls
  `useSuspenseQuery(query)` with the same `queryOptions`.
- Search params go through `validateSearch` with `z.catch` fallbacks, so a bad link never crashes.
- Show failures with `describeRequestError(error)`: a plain sentence and a retry, never a status
  code, stack or raw JSON.
- Anything persisted (localStorage, cookies) is parsed with a schema on read, with a fallback.
  People already hold the old shape.

## Every page has four states besides ready

```
loading    pendingComponent: skeletons shaped like the final layout, not a centred spinner
empty      Card state "empty" with a way out (clear the search, create the first item)
error      errorComponent: a plain sentence and Retry (reset the query boundary, router.invalidate())
no access  errorComponent when isAccessDenied(error): who to ask, no retry
```

Preview any state with `?state=loading|empty|error|denied`. It works only in development
(`simulatePreview` in `src/shared/lib/preview.ts`). Never put a state switcher on the page.

## Patterns

| Do                                                           | Do not                                         |
| ------------------------------------------------------------ | ---------------------------------------------- |
| Derive values during render                                  | Copy props or query data into state + effect   |
| Let React Compiler memoise                                   | `useMemo`, `useCallback` or `memo` by hand     |
| `useTransition` or a React 19 action for work a click starts | A hand-rolled `isLoading` boolean              |
| UI state that should survive a reload in the URL (`?q=`)     | Filters in component state                     |
| Dates through `Intl` (`formatBuddhistDate` in `shared/lib`)  | A date library                                 |
| Semantic HTML and labelled controls (`<Field label>`)        | `div` with `onClick`, placeholder as the label |
| `motion-safe:` on decorative animation                       | Animation that ignores reduced motion          |
| A long route file while the design moves                     | Splitting a page into files before a reuse     |

Naming: components and their files PascalCase, other files camelCase, booleans `is`, `has` or
`should`, fixed tables UPPER_SNAKE_CASE, `interface` for props and object shapes, `type` for
unions.

## What the base leaves out, and when to add it

The base ships no global store, date library, form library or UI kit. Add one only when a real
screen needs it, from the approved list in [ADR 008](docs/decisions/008-approved-libraries.md),
through the `add-lib` skill.

- Form with validation across fields: `@tanstack/react-form` with zod (Standard Schema) inside
  `Field`. `react-hook-form` for client work that needs the stable choice.
- Thai date picker: already in the base (`DatePicker`, react-day-picker and `@daypicker/buddhist`
  in a Base UI Popover). Typed date segments or anything else Base UI and DayPicker lack:
  `react-aria-components` for that one component only.
- Many table rows: `@tanstack/react-virtual` under `DataTable`.
- Chart: `recharts`. Toast: Base UI Toast. Command palette: Base UI Autocomplete in a Dialog. Drag
  and drop: `@atlaskit/pragmatic-drag-and-drop`. Rich text: `@tiptap/react`. Icons:
  `lucide-react`. Motion beyond CSS transitions: `motion`.
- A client store: only for client state that distant screens share, that is not server data and
  does not belong in the URL. Ask first.

## Never

1. Install a dependency without asking. Pin it exact, past the 7-day cooldown
   ([ADR 010](docs/decisions/010-supply-chain.md)), and add its row with a measured gzip size to
   [ADR 012](docs/decisions/012-dependencies.md).
2. Add Dockerfiles, CI pipelines, `.env` files or deployment config to the template.
3. Add a package to `trustedDependencies`. Install scripts stay off.
4. Delete or move files the user did not mention.
5. Refactor in the same change as a design edit.
6. `git push` unless the user asks.
7. Call a visual change done without looking at it: `ui-check` at 375, 768 and 1280, every
   `?state=`.
