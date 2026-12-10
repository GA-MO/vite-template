# 012. Every dependency and why

Date: 2026-12-10. Status: accepted.

Runtime sizes are minified and gzipped (`bun build --minify --target browser`, then `gzip -9`),
for the exports the template imports, React external except in its own row. The whole app entry
chunk is 121.9 kB gzip (`vite build`, `gzip -9`).

## Runtime

| Package                  | Version  | gzip                                                                            | Why                                                      |
| ------------------------ | -------- | ------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `react`, `react-dom`     | 19.3.1   | 65.4 kB                                                                         | the UI library                                           |
| `@tanstack/react-router` | 1.170.46 | 28.0 kB                                                                         | typed routes and search params, code splitting (ADR 002) |
| `@tanstack/react-query`  | 5.108.4  | 10.1 kB                                                                         | server state (ADR 006)                                   |
| `zod` (`zod/mini`)       | 4.6.7    | 7.4 kB                                                                          | parse data at the boundary (ADR 003)                     |
| `@base-ui/react`         | 1.9.0    | 9.2 kB Field, 22.9 kB Dialog, 40.3 kB Popover, 44.5 kB Select, 62.0 kB all four | accessible primitives (ADR 007)                          |
| `@tanstack/react-table`  | 9.3.1    | 11.8 kB                                                                         | `DataTable` sorting and row models (ADR 008)             |
| `react-day-picker`       | 10.0.2   | 23.3 kB with the next row                                                       | the calendar inside `DatePicker`                         |
| `@daypicker/buddhist`    | 10.0.2   | (above)                                                                         | Buddhist Era years for `DatePicker`                      |

Base UI and DayPicker load only on pages that use them, because routes are split.

## Tooling (dev only, nothing ships)

| Package                                                                                                           | Why                                             |
| ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `vite`, `@vitejs/plugin-react`                                                                                    | dev server and build                            |
| `@rolldown/plugin-babel`, `@babel/core`, `babel-plugin-react-compiler`                                            | React Compiler                                  |
| `@tanstack/router-plugin`                                                                                         | generates `routeTree.gen.ts`, splits route code |
| `tailwindcss`, `@tailwindcss/vite`                                                                                | styling and the theme                           |
| `@typescript/native` (TS 7), `typescript` (TS 6)                                                                  | type checking and the compiler API (ADR 005)    |
| `openapi-typescript`                                                                                              | `bun run api:types`, 2.3 MB on disk (ADR 014)   |
| `@types/react`, `@types/react-dom`, `@types/node`                                                                 | types                                           |
| `oxlint`, `oxlint-tsgolint`                                                                                       | lint, type-aware (ADR 001)                      |
| `prettier`, `prettier-plugin-tailwindcss`                                                                         | format and class order (ADR 001)                |
| `vitest`, `@vitest/browser`, `@vitest/browser-playwright`, `playwright`                                           | unit tests and story tests in Chrome (ADR 004)  |
| `storybook`, `@storybook/react-vite`, `@storybook/addon-docs`, `@storybook/addon-a11y`, `@storybook/addon-vitest` | component workshop and story tests              |
