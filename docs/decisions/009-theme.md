# 009. One theme file in two layers

Date: 2026-12-10. Status: accepted.

## Decision

The whole theme is `src/theme.css`. No JSON, no generator, no build step.

1. **Knobs**, five custom properties on `:root` that a person edits:

   | Knob             | Default               | What follows it                                      |
   | ---------------- | --------------------- | ---------------------------------------------------- |
   | `--brand`        | `oklch(51% 0.21 264)` | accent, hover, active, soft tint, focus, neutral hue |
   | `--neutral-tint` | `0.012`               | how much brand hue the greys carry                   |
   | `--radius`       | `0.5rem`              | `rounded-control`, `rounded-card` (1.75 times)       |
   | `--font`         | the system UI stack   | `font-sans`                                          |
   | `--density`      | `1`                   | the whole spacing scale (`p-4` is `1rem * density`)  |

2. **Semantic tokens** in `@theme inline`, computed from the knobs with relative colours, such as
   `--color-accent-hover: oklch(from var(--brand) calc(l - 0.06) c h)`. Components use only these
   (`bg-accent`, `text-fg-muted`, `ring-border`).

A theme variant is a `[data-theme='name']` block that overrides knobs. Two examples ship,
`forest` and `ember`, and the Storybook toolbar switches between them.

## Why

- Changing the brand is one line, and hover, active, tints and grey temperature follow. With a
  flat list of colours, a brand change is twenty edits and the hover states drift.
- `@theme inline` writes the formula into each utility, so a `data-theme` set on any element
  re-themes its subtree. A plain `@theme` would resolve the formula once on `:root`.
- Status colours (success, warning, danger) stay fixed. Their meaning must not change with the
  brand.
- Tailwind's default palette, radius, shadow and font scales are reset to `initial`, so
  `bg-blue-500` or `rounded-lg` produce no CSS, and `scripts/conventions.test.ts` fails on them.

This follows the split in react-template's ADR 002 (values separate from logic) without its
JSON file and editor, which existed for Mantine.

## Contrast is a test

The Theme stories in `src/shared/ui/Theme` render every text token on every surface and every
filled pair (`accent-fg` on `accent` and so on) for each theme, then compute the WCAG ratio of
each pair in the browser and fail below 4.5:1. axe's own contrast rule could not do this: it
skipped colours written as `oklch(from …)`. Proof that the check bites: with the ember brand at
`oklch(70% 0.17 32)`, the Ember story fails and names six pairs, for example
`accent-fg on accent (2.88)`.

## Limits

Relative colour syntax needs Chrome 119, Safari 18 or Firefox 128. Older browsers get no colour
for those utilities.
