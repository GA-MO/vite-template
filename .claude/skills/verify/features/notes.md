# Notes

The notes page lists notes from the backend, newest first, 20 per page, with a button that loads
older notes.

## Sub-features

- `notes-list` shows each note's title, the start of its body and its date.
- `notes-paging` loads the next 20 with "Load older notes".
- `notes-backend-down` shows a plain error and "Try again" when the backend does not answer.
- `notes-states` shows loading, empty, error and no-access previews.

## How to get to it (user POV)

- Open `/notes`.
- Click "Notes" in the header.

## Driving it with bun run verify

Preconditions:

- For data, a backend that serves `GET /notes?limit=&cursor=` (bun-template does):
  `bun run verify start --bun-backend <its checkout>` or `--api-url <its URL>`.
- For previews and the backend-down state, `bun run verify start` with no backend is enough.

- **List from the backend.** The card says "N notes", or "Newest 20 notes" when there are more. The log has `GET /backend/notes?limit=20 → 200`.

  ```sh
  bun run verify shot /notes --wait "<a title you expect>"
  ```

- **Empty backend.** With a backend that has no notes. The log still has `→ 200`.

  ```sh
  bun run verify shot /notes --wait "No notes yet"
  ```

- **Paging.** With more than 20 notes. Wait for the title of a note that is only on the second
  page (the 21st newest). The log has a second request with `cursor=`.

  ```sh
  bun run verify shot /notes --wait "Newest 20 notes" --click "Load older notes" --wait "<21st newest title>"
  ```

- **Backend down.** With no backend. The text is "We could not reach the server. It is not answering right now; try again in a moment." with a "Try again" button. The log has `→ 502`.

  ```sh
  bun run verify shot /notes --wait "Could not load notes"
  ```

- **Error preview.** The text is "We could not reach the server. Check your connection and try again."

  ```sh
  bun run verify shot "/notes?state=error" --wait "Could not load notes"
  ```

- **Loading.** Skeleton rows sit where the notes will be.

  ```sh
  bun run verify shot "/notes?state=loading" --wait "Loading notes"
  ```

- **Empty preview.** The empty message, with no backend call.

  ```sh
  bun run verify shot "/notes?state=empty" --wait "No notes yet"
  ```

- **No access.** It says to ask an admin for an API token and has no retry button.

  ```sh
  bun run verify shot "/notes?state=denied" --wait "You do not have access to notes"
  ```

## Gotchas

- `bun run verify` does not create notes. Seed them through the backend's own API or tools, and
  only in a backend whose data you may change.
- The backend-down text and the error-preview text differ on purpose: one is HTTP 502, the other
  a network failure. Prove the one the task asks about.
- `--wait "notes"` matches the header link "Notes" at once, so it proves nothing. Wait for text
  that only the state you want shows.
- The failed request is retried once before the error shows, so the log lists it twice.
