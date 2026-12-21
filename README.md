# vite-template

A React starter for new apps, with the newest stable stack and the house rules already enforced
by tools: React 19 with React Compiler, Vite 8, TypeScript 7 at its strictest, Tailwind CSS 4,
TanStack Router, Query and Table, Base UI, zod 4, Storybook 11 and Vitest 5.

There is no UI kit. `src/shared/ui` holds config-prop components built on Base UI primitives
(Button, Card, Field, Select, Dialog, DatePicker with Buddhist Era years, DataTable), each with a
story for every state. `src/routes/index.tsx` is one example page that loads data through a zod
boundary and TanStack Query and shows loading, empty, error, no access and retry.

## Start a new project

Requires Bun 1.4.5 (`packageManager` in `package.json`; 1.4.4 also works), Node 22.12 or later,
and Google Chrome for the story tests.

```sh
git clone --depth 1 <this repository> my-app
cd my-app
rm -rf .git && git init
bun install
bun run dev
```

Then make it yours:

1. Set `name` in `package.json` and `<title>` in `index.html`.
2. Change the theme (next section).
3. Replace `src/routes/index.tsx`, `src/routes/-projects/` and `public/api/projects.json` with
   the first real page. Keep its loading, empty, error and no-access states.
4. Point it at your backend: `bun run api:types http://localhost:3000/openapi/json` (bun-template)
   or `bun run api:types http://localhost:8080/openapi.json` (go-template), then
   `API_URL=http://localhost:8080 bun run dev` for a backend on another port. The app calls
   `/backend/...`, which `bun run dev` and `bun run preview` forward to `API_URL`; in production
   the host must forward `/backend/` the same way. `src/routes/notes.tsx` and `src/routes/-notes/`
   are the example page that calls it: replace them, and the Notes entry in `NAV_LINKS` in
   `src/routes/__root.tsx`, with your first real page.
5. Read `AGENTS.md`. It is the short rulebook for people and AI agents. `CLAUDE.md` imports it,
   and `.claude/skills/` has recipes for new components, pages, APIs and libraries.
6. Put the link to the backend repository's design doc on the first line of `docs/design.md`.

## Change the theme in 1 minute

Everything lives in `src/theme.css`. Edit the five knobs on lines 2 to 6; every colour, hover and
active state, border and focus ring is computed from them.

| Line | Knob             | What it changes                                                   |
| ---- | ---------------- | ----------------------------------------------------------------- |
| 2    | `--brand`        | the brand colour, as `oklch(lightness chroma hue)`                |
| 3    | `--neutral-tint` | how much of the brand hue tints greys, `0` for pure grey          |
| 4    | `--radius`       | corner radius of controls; cards get 1.75 times this              |
| 5    | `--font`         | the font stack                                                    |
| 6    | `--density`      | scales every spacing utility, `0.875` for compact, `1` for normal |

To rebrand, change only the hue on line 2 (`264` is indigo, `160` green, `32` orange, `300`
violet). Keep lightness near 50% so white text on the brand stays readable. The `forest` and
`ember` blocks below show whole alternative themes; `<html data-theme="forest">` switches to
one, and Storybook's paintbrush toolbar previews them.

`bun run test` fails when any text on any surface drops below 4.5:1 contrast, in all three
themes. The structure is explained in [ADR 009](docs/decisions/009-theme.md).

## Scripts

| Script                    | What it does                                                                                                                 |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `bun run dev`             | Vite dev server on port 5173 (`--port 4000` for another)                                                                     |
| `bun run build`           | Typecheck, then a production build in `dist/`                                                                                |
| `bun run preview`         | Serve `dist/`                                                                                                                |
| `bun run typecheck`       | `tsc -b` with TypeScript 7                                                                                                   |
| `bun run lint`            | oxlint with type-aware rules, then `prettier --check`                                                                        |
| `bun run format`          | oxlint's safe fixes, then Prettier                                                                                           |
| `bun run test`            | Unit tests and convention checks in Node, every story as a test in headless Chrome                                           |
| `bun run storybook`       | Storybook on port 6006                                                                                                       |
| `bun run build-storybook` | Static Storybook in `storybook-static/`                                                                                      |
| `bun run test:smoke`      | Clean copy in a temp folder: install from the lockfile, every check, build, serve, request the API                           |
| `bun run api:types <src>` | Types for the backend API from its `openapi.json` (a path or a URL), see ADR 014                                             |
| `bun run verify <cmd>`    | `start`, `shot <path>`, `doctor`, `stop`: serve the app on a free port and screenshot it in Chrome (`.claude/skills/verify`) |
| `bun run check:latest`    | Fails, with names, when a dependency is behind its latest major; `--write` refreshes the table                               |
| `bun run audit`           | Known vulnerabilities in the installed packages                                                                              |

## Preview page states

Add `?state=loading`, `?state=empty`, `?state=error` or `?state=denied` to the example page URL
in development. The loader simulates that state, so designers can see every state before an API
exists. The switch is compiled out of production builds.

## Supply chain

`bunfig.toml` pins every install exactly and refuses versions younger than 7 days
(`minimumReleaseAge`), so a hijacked release has a week to be caught before it can land here.
`trustedDependencies` is empty, so no package runs an install script. The lockfile is committed.
See [ADR 010](docs/decisions/010-supply-chain.md).

## Bump versions

1. `bun run check:latest` lists every package and its status. It exits 1 and names the packages
   that are a major behind, or pinned inside the cooldown.
2. For each package behind, read its changelog from the pinned version to the newest allowed
   one. Note breaking changes and new defaults.
3. Update the pins in `package.json` to the newest version at least 7 days old, then
   `bun install`.
4. `bun run test:smoke` must pass. Open `bun run dev` and `bun run storybook` and look.
5. `bun run check:latest --write` refreshes the table below with today's date.

TypeScript is installed twice on purpose: `@typescript/native` is TypeScript 7 for `tsc`, and
`typescript` is TypeScript 6 for tools that still need its JavaScript API. Bump both. See
[ADR 005](docs/decisions/005-typescript-7-and-6.md).

## Versions

Generated by `bun run check:latest --write`. Do not edit by hand.

<!-- versions:start -->

Generated by `bun run check:latest --write` on 2026-12-21.

| Package                              | Pinned   | Latest on npm | Status                                        |
| ------------------------------------ | -------- | ------------- | --------------------------------------------- |
| @babel/core                          | 8.1.7    | 8.1.9         | newest allowed (8.1.9 is under 7 days old)    |
| @base-ui/react                       | 1.9.0    | 1.10.0        | newest allowed (1.10.0 is under 7 days old)   |
| @daypicker/buddhist                  | 10.0.3   | 10.0.3        | latest                                        |
| @rolldown/plugin-babel               | 0.3.2    | 0.3.2         | latest                                        |
| @storybook/addon-a11y                | 11.0.5   | 11.0.7        | newest allowed (11.0.7 is under 7 days old)   |
| @storybook/addon-docs                | 11.0.5   | 11.0.7        | newest allowed (11.0.7 is under 7 days old)   |
| @storybook/addon-vitest              | 11.0.5   | 11.0.7        | newest allowed (11.0.7 is under 7 days old)   |
| @storybook/react-vite                | 11.0.5   | 11.0.7        | newest allowed (11.0.7 is under 7 days old)   |
| @tailwindcss/vite                    | 4.3.5    | 4.3.5         | latest                                        |
| @tanstack/react-query                | 5.108.7  | 5.108.9       | newest allowed (5.108.9 is under 7 days old)  |
| @tanstack/react-router               | 1.171.0  | 1.171.0       | latest                                        |
| @tanstack/react-table                | 9.3.1    | 9.3.3         | newest allowed (9.3.3 is under 7 days old)    |
| @tanstack/router-plugin              | 1.170.1  | 1.170.1       | latest                                        |
| @types/node                          | 26.6.12  | 26.6.12       | latest                                        |
| @types/react                         | 19.3.3   | 19.3.4        | newest allowed (19.3.4 is under 7 days old)   |
| @types/react-dom                     | 19.3.0   | 19.3.0        | latest                                        |
| @typescript/native (typescript)      | 7.0.2    | 7.1.2         | newest allowed (7.1.2 is under 7 days old)    |
| @vitejs/plugin-react                 | 6.3.1    | 6.3.1         | latest                                        |
| @vitest/browser                      | 5.1.2    | 5.1.2         | latest                                        |
| @vitest/browser-playwright           | 5.1.2    | 5.1.2         | latest                                        |
| babel-plugin-react-compiler          | 1.0.0    | 1.0.0         | latest                                        |
| openapi-typescript                   | 7.13.0   | 7.13.0        | latest                                        |
| oxlint                               | 1.97.0   | 1.98.0        | newest allowed (1.98.0 is under 7 days old)   |
| oxlint-tsgolint                      | 7.0.2009 | 7.1.2000      | newest allowed (7.1.2000 is under 7 days old) |
| playwright                           | 1.66.0   | 1.66.1        | newest allowed (1.66.1 is under 7 days old)   |
| prettier                             | 3.10.2   | 3.10.3        | newest allowed (3.10.3 is under 7 days old)   |
| prettier-plugin-tailwindcss          | 0.8.1    | 0.8.1         | latest                                        |
| react                                | 19.3.1   | 19.3.1        | latest                                        |
| react-day-picker                     | 10.0.3   | 10.0.3        | latest                                        |
| react-dom                            | 19.3.1   | 19.3.1        | latest                                        |
| storybook                            | 11.0.5   | 11.0.7        | newest allowed (11.0.7 is under 7 days old)   |
| tailwindcss                          | 4.3.5    | 4.3.5         | latest                                        |
| typescript (@typescript/typescript6) | 6.0.2    | 6.0.2         | latest                                        |
| vite                                 | 8.4.2    | 8.4.4         | newest allowed (8.4.4 is under 7 days old)    |
| vitest                               | 5.1.2    | 5.1.2         | latest                                        |
| zod                                  | 4.6.7    | 4.6.7         | latest                                        |

<!-- versions:end -->

## Decisions

- [001. Lint with oxlint, format with Prettier](docs/decisions/001-lint-and-format.md)
- [002. TanStack Router with file routes](docs/decisions/002-router.md)
- [003. zod/mini at the data boundary](docs/decisions/003-zod-mini.md)
- [004. Story tests run in the installed Google Chrome](docs/decisions/004-browser-tests-on-installed-chrome.md)
- [005. TypeScript 7 for type checking, TypeScript 6 for tools](docs/decisions/005-typescript-7-and-6.md)
- [006. Server state lives in TanStack Query](docs/decisions/006-server-state-in-tanstack-query.md)
- [007. Base UI under our own components](docs/decisions/007-base-ui-primitives.md)
- [008. Approved libraries for what Base UI does not cover](docs/decisions/008-approved-libraries.md)
- [009. One theme file in two layers](docs/decisions/009-theme.md)
- [010. Supply chain: no install scripts, a 7-day cooldown, a lockfile and an audit](docs/decisions/010-supply-chain.md)
- [011. Code lives next to its route until it has a second user](docs/decisions/011-structure.md)
- [012. Every dependency and why](docs/decisions/012-dependencies.md)
- [013. House rules are enforced by tools, not by prose](docs/decisions/013-checks-are-tests.md)
