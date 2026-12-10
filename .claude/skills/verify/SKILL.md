---
name: verify
description: Launch this React app (or its Storybook) on a port you choose, with sample data or a real backend, open any page and state in Chrome, save screenshots at 375, 768 and 1280 with the requests the page made, then stop everything. Use whenever you need to see the running app, prove a change works, reproduce a bug, or capture evidence.
---

# Verify the running app

`bun run verify` does the whole cycle: start a server, check it, drive Chrome, save evidence, stop.
It starts only processes it can stop again, and it never touches a server it did not start.

## Quick start

```sh
bun run verify start
bun run verify shot "/notes?state=error" --wait "Could not load notes"
bun run verify stop
```

That opens `/notes` in its simulated error state (`?state=error`, no backend involved) and saves
`.verify/evidence/notes-state-error-375.png`, `-768.png` and `-1280.png`. Every page and state is
in [the feature map](features/README.md).

## Launch

```sh
bun run verify start [--port N] [--api-url URL | --bun-backend DIR] [--storybook]
```

- **Port.** `--port N`, else `$TWIN_PORT`, else a free port. The command prints the URL. Ports
  below 1024 are refused. It refuses a port that something else already answers on.
- **Sample data** (no flag). `/` reads `public/api/projects.json`. `/notes` calls the backend, so
  with no backend it shows its error state ("We could not reach the server"). That is expected.
- **Backend by URL.** `--api-url http://localhost:3000` (or `API_URL` already in the
  environment) proxies `/backend/...` there. Start and stop that backend yourself, the way its own
  README says.
- **Bun backend on a socket.** `--bun-backend ../bun-template` runs `bun run dev` in that
  checkout with its server on a unix socket, and proxies `/backend/...` to the socket. Use it when
  you may hold only one port. `stop` stops the backend too. The checkout needs `bun install`
  first. Its own data stays in that checkout (bun-template keeps PGlite in `.data/pglite`).
- **Storybook.** `--storybook` serves Storybook instead of the app. Open a story with
  `shot "/iframe.html?id=<story-id>&viewMode=story"`. Story ids are the keys of
  `http://localhost:<port>/index.json`, such as `shared-ui-button--primary`.

Ready means `/` returned the app's HTML (`/iframe.html` for Storybook), not only that a process
started. When the server exits or is not ready in 60 s, `start` prints the end of its log, stops
what it started and exits 1. Running `start` again with the same setup prints the running URL and
changes nothing, also without `--port`. A different setup on a port that is up fails: `stop` it
first.

## Doctor

```sh
bun run verify doctor
```

Read-only. For every run this checkout started it prints `ok` or `FAIL` for: the process is alive,
the port serves the app, the backend process is alive, and `/backend` reaches the backend (status
502 means it does not). Run it first whenever a page looks wrong. Exit code 1 when a check fails.

## Drive

```sh
bun run verify shot <path> [--wait TEXT] [--click NAME] [--fill LABEL=VALUE] ...
                           [--name NAME] [--widths 375,768,1280] [--port N]
```

- `<path>` starts with one slash: `/`, `/notes`, `/?q=atlas`, `/notes?state=empty`.
- Steps run in the order given, at every width, in a fresh Chrome page:
  - `--wait TEXT` waits up to 15 s until text containing TEXT, in any case, is visible. Pick
    text only the wanted state shows: `--wait "notes"` already matches the header link "Notes".
  - `--click NAME` clicks the button or link whose accessible name contains NAME.
  - `--fill LABEL=VALUE` types VALUE into the field labelled LABEL.
- With no step it waits until the network is idle. Pass `--wait` with the text that proves the
  state you want; a screenshot of a page still loading proves nothing.
- `--port` is needed only when more than one run is up.
- It drives Google Chrome through the project's Playwright. For anything the steps cannot do
  (hover, keyboard, drag), drive the same URL with your own browser tool, then `stop` as usual.

`?state=loading|empty|error|denied` previews a page state in development. It needs no backend and
works on every page that loads data. `loading` never finishes, so wait for its "Loading" text.

## Evidence

Each `shot` writes to `.verify/evidence/` (git ignores it), named after `--name` or the path:

| File                        | What it proves                                                                                                   |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `<name>-<width>.png`        | The full page after the steps, one per width                                                                     |
| `<name>.aria.yml`           | The accessibility tree at the widest width: headings, text, names                                                |
| `<name>.log`                | The URL, the steps, every `/backend` and `/api` request and every failed request with its status, console errors |
| `<name>-<width>-failed.png` | The screen when a step failed                                                                                    |

The command prints the screenshot paths and each request. Look at every screenshot before you
call something done. Proof standards:

- Reach the page the way a user does: the URL, a nav link, a click. Never call internal functions.
- Capture the action and the result: a `--click` step and the screen after it, not only the end.
- Data from a backend is proven by `GET /backend/... → 200` in the log next to the screenshot,
  not by the screenshot alone.
- A step that fails exits 1, names the width and the step, and saves the failed screen.

## Cleanup

```sh
bun run verify stop [--port N]
```

Stops every run this checkout started (or only port N): the server, its child processes and a
`--bun-backend` backend, then deletes `.verify/run/` files and the socket. It keeps
`.verify/evidence/`. A `shot` replaces the earlier files of the same name, so evidence is always
from the latest run. It prints a warning when the port still answers afterwards. Run it at the end
of every session and after every failed attempt. Check nothing is left:

```sh
lsof -nP -iTCP:<port> -sTCP:LISTEN
```

## Helpers

- `scripts/verify.ts` is the command behind `bun run verify`. Bad input (a port such as `80` or
  `4102.5`, a path without a slash, a width such as `0`) is refused with a message that says what
  to pass instead.
- `scripts/bunSocket.ts` is preloaded into a `--bun-backend` backend. It moves `Bun.serve` from
  its port to the socket in `VERIFY_BACKEND_SOCKET`. It is verification scaffolding, never part
  of the app.
- Run state lives in `.verify/run/<port>.json` (process ids with their start times, backend, start
  time) with the server log next to it in `.verify/run/<port>.log`. A process id whose start time
  no longer matches belongs to someone else now, and `stop` leaves it alone.

## Gotchas

- `bun run dev` alone moves to the next port when its port is busy. `verify start` uses
  `--strictPort` and fails instead, so the URL it prints is always the one serving.
- The `error` preview retries once, so it appears after about 3.5 s. `denied` appears after about
  1.2 s. `--wait` covers both.
- Vite's proxy to a unix socket needs `changeOrigin: false`; with `true` the Vite process
  crashes with `ERR_HTTP_INVALID_HEADER_VALUE` on the first `/backend` request. `--bun-backend`
  sets it; `vite.config.ts` keeps `true` for normal URLs.
- A Bun backend still prints `Listening on http://localhost:3000` when it is on the socket.
  Nothing listens on 3000; `doctor` shows where `/backend` really goes.
- Error and no-access pages log the error React caught, so one to three console errors in
  `<name>.log` are expected there. Anywhere else a console error is a finding.
- `?state=error` simulates a network failure. The real backend-down page is `/notes` with no
  backend, and its log shows `→ 502`. Report the one you actually drove.
- Previews (`?state=`) work only under the dev server that `start` runs, never in a production
  build.
