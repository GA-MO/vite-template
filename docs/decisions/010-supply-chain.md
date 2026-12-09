# 010. Supply chain: no install scripts, a 7-day cooldown, a lockfile and an audit

Date: 2026-12-10. Status: accepted.

## Decision

| Guard                       | Where                                       | What it does                                                              |
| --------------------------- | ------------------------------------------- | ------------------------------------------------------------------------- |
| No lifecycle scripts        | `"trustedDependencies": []` in package.json | Bun runs no `postinstall` of any package, not even its default trust list |
| 7-day release cooldown      | `minimumReleaseAge = 604800` in bunfig.toml | Bun resolves only versions published at least 7 days ago                  |
| Exact pins                  | `exact = true` in bunfig.toml, every pin    | a bump is a reviewable diff                                               |
| Committed lockfile          | `bun.lock`                                  | `test:smoke` installs with `--frozen-lockfile`                            |
| Audit                       | `bun run audit` (`bun audit`)               | exits 1 on a known advisory                                               |
| Banned packages             | `scripts/conventions.test.ts`               | fails on axios and the other packages in ADR 008                          |
| Major versions stay current | `bun run check:latest`, run by `test:smoke` | fails when a pin is a major behind, or younger than the cooldown          |

## Evidence

- Cooldown: on 2026-12-10, `bun add @tanstack/react-query` installed 5.108.4, not the latest
  5.108.7 published on 2026-12-08.
- Install scripts: the only package in the tree with one is `esbuild` (Storybook's dependency),
  whose `postinstall` only checks its binary. With `trustedDependencies: []` it does not run, and
  `bun run test:smoke` (fresh install, build, Storybook build) passes.
- Audit on 2026-12-10: `No vulnerabilities found (checked 330 packages)`.

## The cooldown and "latest"

The policy is the newest version that is at least 7 days old, within the newest major. On
2026-12-10 that put Storybook at 11.0.1 (11.0.3 is from 2026-12-07), Vite at 8.4.1, oxlint at
1.96.0 and TanStack Router at 1.170.46. `check:latest` reports such a pin as "newest allowed" and
fails only for a major behind or a pin inside the cooldown.

Versions already in `bun.lock` stay as they are, so the cooldown applies when a version is
chosen, not on every install.
