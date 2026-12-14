# 013. House rules are enforced by tools, not by prose

Date: 2026-12-10. Status: accepted.

Every rule a tool can check is checked by one, and AGENTS.md does not repeat it.

| Rule                                    | Enforced by                                              |
| --------------------------------------- | -------------------------------------------------------- |
| Strict types, no `any`, no `as`, no `!` | `tsconfig.base.json` and `.oxlintrc.json`                |
| React Compiler and hooks rules          | `.oxlintrc.json`                                         |
| Floating promises, unsafe `any` flow    | `.oxlintrc.json` type-aware rules                        |
| No comments in code                     | `scripts/conventions.test.ts`                            |
| `oxlint-disable` names rules and why    | `scripts/conventions.test.ts` (below)                    |
| Theme classes only, no arbitrary values | `scripts/conventions.test.ts` with Tailwind's own parser |
| Import boundaries                       | `scripts/conventions.test.ts` (ADR 011)                  |
| No banned packages                      | `scripts/conventions.test.ts` (ADR 008)                  |
| Text contrast in every theme            | Theme stories (ADR 009)                                  |
| Accessibility of every story            | `a11y: { test: 'error' }` in `.storybook/preview.tsx`    |
| Versions current, cooldown respected    | `bun run check:latest` in `test:smoke` (ADR 010)         |

## Lint escapes

A comment may still switch off oxlint rules, for the next line, its own line or the rest of the
file, but only by naming them and giving a reason after `--`:
`// oxlint-disable-next-line no-console -- the CLI prints its result`. An `oxlint-disable` with no
rule names, or with no reason, fails the test.
`no-floating-promises` and `no-explicit-any` cannot be disabled at all: an unhandled promise and
an `any` both hide errors at runtime, and the fix (`await`, `.catch`, a zod schema) is always
available.

## Why a test file and not oxlint plugins

oxlint can run custom JavaScript rules (`jsPlugins`), but the oxc docs call them alpha and "not
subject to semver", and a rule there cannot load Tailwind's design system, which is async. The
checks run with `bun run test` instead, in about a second.

## How the class check works

It collects strings only where classes live: `className` and `classNames` attributes and
properties, `cx(...)` arguments, and constants named `*_CLASS` or `*_CLASSES`. Lookup keys
(`ALIGN_CLASS[align]`) and comparisons are skipped. Each token is then:

- **arbitrary** if it contains `[` or `(`. No named Tailwind utility or variant does, so this
  catches every arbitrary value, property, variant and `(--var)` shorthand;
- **unknown** if Tailwind's design system, loaded from `src/styles.css`, produces no CSS for it.
  That catches `text-blue-500`, `rounded-lg` and typos, because the default scales are reset.
