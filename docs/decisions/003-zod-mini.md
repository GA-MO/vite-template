# 003. zod/mini at the data boundary

Date: 2026-12-09. Status: accepted.

## Decision

Schemas import `zod/mini` (`import * as z from 'zod/mini'`), not the classic `zod` API.

## Why

Same schema (object, string, number, ISO date, enum) parsed in a minimal Vite 8 app, gzip -9 of
all JS measured the same way as in 002, React 19 baseline 67.5 kB:

| Import     | JS gzip | Cost    |
| ---------- | ------- | ------- |
| `zod`      | 90.8 kB | 23.3 kB |
| `zod/mini` | 72.4 kB | 4.9 kB  |

The classic API's methods cannot be tree-shaken, so every page pays for all of them. The
template's own bundle dropped from 124.0 kB to 107.3 kB gzip after the switch.

## How to write mini schemas

| Classic                      | Mini                                                    |
| ---------------------------- | ------------------------------------------------------- |
| `z.string().min(1)`          | `z.string().check(z.minLength(1))`                      |
| `z.string().trim()`          | `z.string().check(z.trim())`                            |
| `z.number().min(0).max(100)` | `z.number().check(z.gte(0), z.lte(100))`                |
| `x.optional()`               | `z.optional(x)`                                         |
| `x.catch(v)`                 | `z.catch(x, v)`                                         |
| `x.refine(fn)`               | `x.check(z.refine(fn))`                                 |
| `x.transform(fn)`            | `z.pipe(x, z.transform(fn))`                            |
| `schema.safeParse(data)`     | `schema.safeParse(data)` or `z.safeParse(schema, data)` |

`fetchJson` accepts any zod schema (`z.core.$ZodType`), so a project that prefers the classic API
can switch imports without touching it.
