---
name: new-component
description: Create a shared UI component with config props, Base UI inside, semantic tokens and a story for every state. Use when asked for a new component, a new control, or when a piece of a route gets a second user.
---

# New component

1. Look first. Run `bun run storybook` or read `src/shared/ui/*/`. If a component almost fits,
   add a prop to it only when the change is small; otherwise write a new one and leave the old one.
2. Pick the place. One route uses it: a `-folder` next to that route. Two or more:
   `src/shared/ui/<Name>/<Name>.tsx`.
3. Write the API as config props, the way `Select` and `Dialog` do:
   - `label`, `hint`, `error`, `disabled`, `required` like HTML.
   - States that cannot coexist are one union prop, as `Card`'s `state`.
   - Variants are a `VARIANT_CLASS` map keyed by a union.
   - Optional props are `?: T | undefined`.
   - Interactive parts come from `@base-ui/react/<part>`. Read the part's page at
     https://base-ui.com/react/components before using it. Form controls sit in `FieldFrame`
     from `src/shared/ui/Field/Field.tsx` so label, hint and error are wired for you.
4. Style with semantic utilities only (`bg-surface`, `text-fg-muted`, `rounded-control`,
   `shadow-popover`). Base UI exposes state as `data-*` attributes: style them with
   `data-open:`, `data-highlighted:`, `group-data-selected:`. Never `[&...]:`.
5. Write `<Name>.stories.tsx` in CSF 4, copying the shape of `Select.stories.tsx`:
   `const meta = preview.meta({ component })`, then one `meta.story` per state a user can see
   (default, filled, error, disabled, long text, and loading or empty when they apply). Add a
   `play` that does what a user does (open, pick, close with Escape) and asserts what they see.
6. Check: `bun run typecheck && bun run lint && bun run test`. Then run `ui-check` on the
   stories.
