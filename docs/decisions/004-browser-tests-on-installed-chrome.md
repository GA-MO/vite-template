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
