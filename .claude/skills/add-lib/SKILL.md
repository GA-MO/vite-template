---
name: add-lib
description: Install a library from the approved list in docs/decisions/008, pinned past the 7-day cooldown, wrapped as a config-props component with stories, with its ADR row. Use when a screen needs a form, chart, toast, command palette, drag and drop, rich text, icons, motion or virtual rows.
---

# Add an approved library

1. Find the need in `docs/decisions/008-approved-libraries.md`. Not listed? Stop and ask; a
   new library needs its own ADR first. Always ask before installing.
2. Read the library's current docs and changelog for the version you install. Do not code from
   memory.
3. Install exact, past the cooldown: `bun add <name>`. `bunfig.toml` sets `exact = true` and
   `minimumReleaseAge`, so Bun picks the newest version at least 7 days old. Never add it to
   `trustedDependencies`. Run `bun pm untrusted` to see if it wanted an install script.
4. Measure its size the way ADR 012 does: an entry file importing only what you use,
   `bun build --minify --target browser --external react --external react-dom`, then `gzip -9`.
   Add a row to `docs/decisions/012-dependencies.md`: name, version, gzip size, why.
5. Wrap it in `src/shared/ui/<Name>/` as one component with config props, styled with semantic
   tokens, following the `new-component` skill:
   - Form: `<Form schema onSubmit>` with `@tanstack/react-form`, fields rendered through
     `FieldFrame`.
   - Chart: `<LineChart data x y />` with `recharts`, colours from `var(--color-*)` tokens.
   - Toast: `@base-ui/react/toast` behind a `toast()` helper and one provider in `main.tsx`.
   - Command palette: `@base-ui/react/autocomplete` inside `Dialog`.
   - Virtual rows: `@tanstack/react-virtual` inside `DataTable`, behind a `virtual` prop.
6. Write stories for every state and a `play` test, then run `bun run check:latest`,
   `bun run audit`, `bun run typecheck && bun run lint && bun run test`.
