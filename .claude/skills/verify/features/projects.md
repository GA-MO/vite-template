# Projects

The home page lists every project with its client, owner, status, progress and due date, three
stats above the list, and a search that filters the list.

## Sub-features

- `projects-list` shows the stats and every project from `public/api/projects.json`.
- `projects-search` filters by project, client or owner and keeps the query in `?q=`.
- `projects-no-match` shows a message and a way to clear a search with no result.
- `projects-states` shows loading, empty, error and no-access states.

## How to get to it (user POV)

- Open `/`.
- Click "Projects" in the header, or the "Workspace" link.
- Click "Go to projects" on the not-found page.

## Driving it with bun run verify

Preconditions:

- `bun run verify start` is up. No backend is needed: the data is the sample file.

- **List.** The stats read Active 5 ("6 in total"), On track 3 ("60% of active") and Behind 2. The card "All projects" says "6 of 6". The log has `GET /api/projects.json → 200`.

  ```sh
  bun run verify shot / --wait "All projects"
  ```

- **Search.** Only "Atlas billing migration" is listed.

  ```sh
  bun run verify shot / --name projects-search --fill "Search projects=atlas" --wait "1 of 6"
  ```

- **No match.** The message names the query. "Clear search" brings back all six.

  ```sh
  bun run verify shot "/?q=zzz" --wait "No projects match" --click "Clear search" --wait "6 of 6"
  ```

- **Loading.** Skeletons sit where the stats and rows will be. The search box is disabled.

  ```sh
  bun run verify shot "/?state=loading" --wait "Loading projects"
  ```

- **Empty.** The stats read 0.

  ```sh
  bun run verify shot "/?state=empty" --wait "No projects yet"
  ```

- **Error.** The text is "We could not reach the server. Check your connection and try again." with a "Try again" button.

  ```sh
  bun run verify shot "/?state=error" --wait "Could not load projects"
  ```

- **No access.** It says to ask a workspace admin and has no retry button.

  ```sh
  bun run verify shot "/?state=denied" --wait "You do not have access to projects"
  ```

- **Long text.** The third row's name, "Regional infrastructure modernisation for the northern distribution centres", ends in an ellipsis and the status badge stays on the row.

  ```sh
  bun run verify shot / --widths 375 --wait "All projects"
  ```

## Gotchas

- The sample file is served by Vite from `public/`, not through `/backend`. `?state=error` is the
  only way to see this page's error state without editing that file.
- `?q=` survives reloads. A recipe that starts on `/?q=...` starts filtered.
