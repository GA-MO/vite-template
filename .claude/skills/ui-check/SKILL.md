---
name: ui-check
description: Judge a UI change on the real screen at 375, 768 and 1280 in every state, against the request. Use after every UI change, or when asked how something looks. The verify skill runs the app and takes the screenshots; this skill says what to look for.
---

# Look at the real screen

Never guess what the UI looks like. Go and look.

1. Start the app and take the screenshots with the `verify` skill
   (`.claude/skills/verify/SKILL.md`). Its feature map lists every page, how to reach it and the
   command for each state. A component: `bun run verify start --storybook`, then
   `bun run verify shot "/iframe.html?id=shared-ui-button--primary&viewMode=story"`, and each theme with
   `&globals=theme:forest` or `theme:ember`.
2. Shoot every width (375, 768 and 1280, the default) and every state the page has:
   `?state=loading`, `?state=empty`, `?state=error`, `?state=denied`.
3. Use it. Click what a user clicks with `--click` and `--fill`: open and close popups, Retry with
   the API failing, type a very long value. For Escape, Tab and hover, drive the same URL with your
   browser tool.
4. Look at each image and answer:
   - Does it match the request, point by point?
   - Is anything broken: overlap, overflow, clipped text, a jump when data arrives?
   - Does spacing and radius match the rest of the page?
   - Does anything look like an admin panel or a template? Fix it.
5. Fix and shoot again until it is right. Then `bun run verify stop`.
6. Report what changed, the widths and states you checked, the evidence files, and any decision
   you made.
