# Verification map

Every page of the app, how a user reaches it, and the `bun run verify` commands that prove each
state. Read this index, then the page's file. When a route is added, renamed or removed, change
its file here in the same commit.

## Baseline

- Start with `bun run verify start` (sample data) unless a recipe names a backend.
- Every page has the header: the link "Workspace" and a navigation named "Main" with the links
  "Projects" (`/`) and "Notes" (`/notes`). The current page's link is highlighted.
- `?state=loading|empty|error|denied` previews a state on every page that loads data, in
  development only.
- A path that is not a route shows "Page not found", "This page does not exist" and a "Go to
  projects" link: `bun run verify shot /missing --wait "This page does not exist"`.

## Driving conventions

- Prefer visible text and accessible names (`--wait "All projects"`, `--click "Try again"`) over
  anything else. The names below are copied from the running app.
- Error, empty and denied titles are paragraphs, not headings. Wait for their text.
- Each recipe starts from a fresh page at each width. Steps do not carry over between `shot`
  commands.

## Proof and skip reporting

- Report the evidence files the command printed, and the request lines for data you claim came
  from a backend.
- A state you could not reach goes in the report with the command you ran and its output. Never
  report a preview (`?state=error`) as proof of the real failure path, or the reverse.

## Pages

- [Projects](projects.md) at `/` covers the stats, the list, search, and the four states.
- [Notes](notes.md) at `/notes` covers the list from the backend, paging, and the four states.
