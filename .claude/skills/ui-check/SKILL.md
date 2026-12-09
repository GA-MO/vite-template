---
name: ui-check
description: Open the real page or story in Chrome, screenshot it at 375, 768 and 1280, try every state and check it against the request. Use after every UI change, or when asked how something looks.
---

# Look at the real screen

Never guess what the UI looks like. Go and look.

1. Find a running server. The app answers on `bun run dev` (5173 unless a port was passed),
   Storybook on `bun run storybook` (6006). If none runs, start one yourself and stop it when
   you finish. Never stop a server you did not start; someone may be looking at it.
2. Open it in Chrome through the browser tool you have (Baton, chrome-devtools MCP). Without
   one, use headless Chrome with its own profile:
   ```sh
   SHOT="$(mktemp -d)"
   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
     --user-data-dir="$SHOT/profile" --window-size=1280,900 --virtual-time-budget=8000 \
     --screenshot="$SHOT/page.png" "http://localhost:5173/" &
   for i in $(seq 1 30); do [ -s "$SHOT/page.png" ] && break; sleep 1; done
   pkill -f "$SHOT/profile"
   ```
   Headless never exits on its own (Vite keeps a websocket open), so poll for the file.
3. Shoot every width: 375, 768, 1280. Shoot every state: `?state=loading`, `?state=empty`,
   `?state=error`, `?state=denied`. A story: `/iframe.html?id=<story-id>`, and each theme
   with `&globals=theme:forest` or `theme:ember`.
4. Use it. Click what a user clicks: open and close popups, press Escape and Tab, Retry with the
   API failing, type a very long value.
5. Look at each image and answer:
   - Does it match the request, point by point?
   - Is anything broken: overlap, overflow, clipped text, a jump when data arrives?
   - Does spacing and radius match the rest of the page?
   - Does anything look like an admin panel or a template? Fix it.
6. Fix and shoot again until it is right. Delete `$SHOT` when done.
7. Report what changed, the widths and states you checked, and any decision you made.
