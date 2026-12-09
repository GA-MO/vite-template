# 004. Story tests run in the installed Google Chrome

Date: 2026-12-09. Status: accepted.

## Decision

The `storybook` Vitest project runs every story in headless Google Chrome from
`/Applications` (`playwright({ launchOptions: { channel: 'chrome' } })`), not in Playwright's
own Chromium download.

## Why

- Playwright pins a browser build per release. Every bump downloads another copy (about 150 MB)
  into `~/Library/Caches/ms-playwright`, and old copies stay. The machines this template runs on
  already have Chrome, and the owner tests in Chrome only.
- Nothing to install after `bun install`, so `bun run test` works on a fresh copy.

## When to change it

On a machine without Google Chrome, remove `launchOptions` from `vitest.config.ts` and run
`bunx playwright install chromium-headless-shell` once.

## The story tests must load the Vite config

Until 2026-12-10 the `storybook` project did not extend `vite.config.ts`, so Tailwind never ran
in the story tests. Every story rendered unstyled, and the a11y checks, colour contrast included,
looked at black text on a white page. The project now has `extends: './vite.config.ts'`, so the
tests see the same CSS and the same React Compiler output as the app. The Theme stories prove it:
they fail when a theme's text drops below 4.5:1 (ADR 009).
