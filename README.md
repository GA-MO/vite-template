# vite-template

A React starter whose pinned versions are bumped every week. Copy it to start a new app with the latest stable stack and
the house conventions already in place: React 19 with React Compiler, Vite 8, TypeScript 7 at its
strictest, Tailwind CSS 4 tokens, TanStack Router, zod, Storybook 11 and Vitest 5.

There is no UI kit. `src/components` has three config-prop components (Button, Card, Field), each
with stories for every state, and `src/routes/index.tsx` is one example page that loads data
through a zod boundary and shows loading, empty, error and retry.

## Start a new project

Requires Bun (tested with 1.4.4), Node 22.12 or later (the floor Vite 8 and Vitest 5 set), and
Google Chrome for the story tests.

```sh
git clone --depth 1 <this repository> my-app
cd my-app
rm -rf .git && git init
bun install
bun run dev
```

Then make it yours:

1. Set `name` in `package.json` and `<title>` in `index.html`.
2. Replace the colours in `@theme` in `src/styles.css` with the brand's. Keep the token names.
3. Replace `src/routes/index.tsx`, `src/routes/-projects/` and `public/api/projects.json` with
   the first real page. Keep the loading, empty and error states.
4. Read `CLAUDE.md`. It is the rulebook for people and for AI agents working in the project.

## Scripts

| Script                    | What it does                                                                                                                                         |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run dev`             | Vite dev server on port 5173                                                                                                                         |
| `bun run build`           | Typecheck, then a production build in `dist/`                                                                                                        |
| `bun run preview`         | Serve `dist/`                                                                                                                                        |
| `bun run typecheck`       | `tsc -b` with TypeScript 7                                                                                                                           |
| `bun run lint`            | oxlint with type-aware rules, then `prettier --check`                                                                                                |
| `bun run format`          | Prettier, then oxlint's safe fixes                                                                                                                   |
| `bun run test`            | Unit tests in Node and every story as a test in headless Chrome                                                                                      |
| `bun run storybook`       | Storybook on port 6006                                                                                                                               |
| `bun run build-storybook` | Static Storybook in `storybook-static/`                                                                                                              |
| `bun run test:smoke`      | Copies the template to a temp folder, installs from the lockfile, runs every check and the build, serves it and requests the page and the sample API |
| `bun run versions`        | Compares every pinned package with the npm registry                                                                                                  |

## Preview page states

Add `?state=loading`, `?state=empty`, `?state=error` or `?state=denied` to the example page URL
in development.
The loader simulates that state, so designers can see all four states before an API exists. The
switch is compiled out of production builds.

## Bump versions

Every package is pinned to an exact version so a bump is a reviewable diff.

1. `bun run versions` lists every package that is behind. It exits with code 1 when one is.
2. For each package behind, read its changelog from the pinned version to the latest. Note
   breaking changes and new defaults.
3. Update the pins in `package.json`, then `bun install`.
4. `bun run test:smoke` must pass. Open `bun run dev` and `bun run storybook` and look at the
   example page and the stories.
5. `bun run versions --write` refreshes the table below with today's date.
6. Commit on a branch named `chore/bump-<yyyy-mm-dd>` and list the notable changelog items in the
   commit message.

TypeScript is installed twice on purpose: `@typescript/native` is TypeScript 7 for `tsc`, and
`typescript` is TypeScript 6 for tools that need its JavaScript API. Bump both. See
`docs/decisions/001-lint-and-format.md`.

## Versions

<!-- versions:start -->

Checked against the npm registry on 2026-12-09.

| Package                              | Pinned   | Status |
| ------------------------------------ | -------- | ------ |
| @babel/core                          | 8.1.5    | latest |
| @rolldown/plugin-babel               | 0.3.2    | latest |
| @storybook/addon-a11y                | 11.0.3   | latest |
| @storybook/addon-docs                | 11.0.3   | latest |
| @storybook/addon-vitest              | 11.0.3   | latest |
| @storybook/react-vite                | 11.0.3   | latest |
| @tailwindcss/vite                    | 4.3.5    | latest |
| @tanstack/react-router               | 1.171.0  | latest |
| @tanstack/router-plugin              | 1.170.1  | latest |
| @types/node                          | 26.6.11  | latest |
| @types/react                         | 19.3.3   | latest |
| @types/react-dom                     | 19.3.0   | latest |
| @typescript/native (typescript)      | 7.0.2    | latest |
| @vitejs/plugin-react                 | 6.3.1    | latest |
| @vitest/browser                      | 5.1.2    | latest |
| @vitest/browser-playwright           | 5.1.2    | latest |
| babel-plugin-react-compiler          | 1.0.0    | latest |
| oxlint                               | 1.97.0   | latest |
| oxlint-tsgolint                      | 7.0.2009 | latest |
| playwright                           | 1.65.2   | latest |
| prettier                             | 3.10.2   | latest |
| prettier-plugin-tailwindcss          | 0.8.1    | latest |
| react                                | 19.3.1   | latest |
| react-dom                            | 19.3.1   | latest |
| storybook                            | 11.0.3   | latest |
| tailwindcss                          | 4.3.5    | latest |
| typescript (@typescript/typescript6) | 6.0.2    | latest |
| vite                                 | 8.4.2    | latest |
| vitest                               | 5.1.2    | latest |
| zod                                  | 4.6.7    | latest |

<!-- versions:end -->

## Decisions

- [001. Lint with oxlint, format with Prettier](docs/decisions/001-lint-and-format.md)
- [002. TanStack Router with file routes](docs/decisions/002-router.md)
- [003. zod/mini at the data boundary](docs/decisions/003-zod-mini.md)
- [004. Story tests run in the installed Google Chrome](docs/decisions/004-browser-tests-on-installed-chrome.md)
