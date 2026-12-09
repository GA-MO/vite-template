# 001. Lint with oxlint, format with Prettier

Date: 2026-12-09. Status: accepted.

## Decision

- Lint with **oxlint 1.97** and type-aware rules through **oxlint-tsgolint 7** (`oxlint --type-aware`).
- Format with **Prettier 3.10** and `prettier-plugin-tailwindcss` for class order.
- No ESLint and no Biome.

## Rules the template needs

Each tool linted this probe file, which holds eight known violations, with the rule set the
template needs switched on:

```tsx
import { useRef, useState } from 'react'

declare const raw: unknown
declare function save(): Promise<void>

export const asCast = raw as { name: string }
export const anyValue: any = 1

export function Probe({ on }: { on: boolean }) {
  if (on) useState(0)
  const [count, setCount] = useState(0)
  setCount(1)
  const ref = useRef(0)
  const random = Math.random()
  save()
  return (
    <div>
      {count}
      {ref.current}
      {random}
    </div>
  )
}
```

| Violation                           | ESLint 10 + typescript-eslint 8.75 + react-hooks 7.1 | oxlint 1.97 + tsgolint 7 | Biome 2.6.10                                   |
| ----------------------------------- | ---------------------------------------------------- | ------------------------ | ---------------------------------------------- |
| `value as Foo` (no casts at all)    | yes                                                  | yes                      | only narrowing casts (`noUnsafeTypeAssertion`) |
| `any`                               | yes                                                  | yes                      | yes                                            |
| floating promise                    | yes                                                  | yes                      | yes (nursery)                                  |
| conditional hook                    | yes                                                  | yes                      | yes                                            |
| `setState` during render            | yes                                                  | yes                      | no                                             |
| impure call during render           | yes                                                  | yes                      | no                                             |
| reading a ref during render         | yes                                                  | yes                      | no                                             |
| non-component export (Fast Refresh) | yes                                                  | yes                      | yes                                            |

The three render rules come from the React Compiler. They matter because the template compiles
with it. Biome has none of them and cannot ban `as` outright, so it is out.

## Speed

Measured on an Apple M4 (10 cores) with Bun's `spawnSync`, seven runs each, wall time. Corpus:
the template's `src` copied 40 times, 641 files and 47,259 lines, resolving types against the
template's `node_modules`. ESLint ran `recommendedTypeChecked` plus the same extra rules as
`.oxlintrc.json` and `eslint-plugin-react-hooks` recommended.

| Command                                     | Median  | Min    | Max     |
| ------------------------------------------- | ------- | ------ | ------- |
| `eslint` (type-aware, same rule set)        | 10.89 s | 9.19 s | 11.39 s |
| `oxlint --type-aware`                       | 0.99 s  | 0.84 s | 1.17 s  |
| `oxlint` without type information           | 0.10 s  | 0.09 s | 0.12 s  |
| `biome lint` (types domain)                 | 0.22 s  | 0.20 s | 0.26 s  |
| `prettier --check` with the Tailwind plugin | 2.50 s  | 2.28 s | 2.75 s  |
| `biome format`                              | 0.09 s  | 0.08 s | 0.13 s  |

oxlint with full type information is 11 times faster than ESLint on the same rules. Limits of the
measurement: every tool reported findings on the corpus (the copied routes resolve to `any`), so
each run did full work, but the copies are repetitive and a real codebase may differ.

## Why Prettier and not a faster formatter

Prettier costs 2.5 s on 47k lines and well under a second on the template. It is the only option
that sorts Tailwind classes against our own `@theme` (`tailwindStylesheet`). Biome's
`useSortedClasses` is a nursery lint with an unsafe fix, and oxfmt is still 0.x. Revisit when
oxfmt reaches 1.0 with Tailwind sorting.

## What we give up

- ESLint plugins with no oxlint port, such as `eslint-plugin-storybook`. oxlint can load ESLint
  plugins through `jsPlugins`, but that is alpha. Not needed today.
- House rules that no linter has (no comments, no arbitrary Tailwind values) live in
  `scripts/conventions.test.ts` instead, so they run with `bun run test` whatever the linter.

## TypeScript 7 and 6 side by side

TypeScript 7 (the native compiler) has no JavaScript compiler API. Storybook's prop table needs
that API, so `package.json` installs both, as Storybook's own TypeScript 7 guide prescribes:

```json
"@typescript/native": "npm:typescript@7.0.2",
"typescript": "npm:@typescript/typescript6@6.0.2"
```

`tsc` runs TypeScript 7. The `typescript` package, which Storybook's docgen and
`scripts/conventions.ts` import, is TypeScript 6. oxlint's type-aware rules run on tsgolint, which
is built on TypeScript 7.
