#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SANDBOX="$(mktemp -d "${TMPDIR:-/tmp}/vite-template-smoke.XXXXXX")"
PORT="${SMOKE_PORT:-4317}"
BASE_URL="http://localhost:$PORT"

cleanup() {
  if [[ -n "${SERVER_PID:-}" ]]; then kill "$SERVER_PID" 2>/dev/null || true; fi
  rm -rf "$SANDBOX"
}
trap cleanup EXIT

step() { printf '\n→ %s\n' "$1"; }

step "copy the template into $SANDBOX"
cd "$REPO_ROOT"
git ls-files -z --cached --others --exclude-standard --deduplicate |
  while IFS= read -r -d '' file; do
    case "${file##*/}" in .env.example) ;; .env*) continue ;; esac
    if [[ -e "$file" ]]; then printf '%s\0' "$file"; fi
  done |
  rsync -a --from0 --files-from=- ./ "$SANDBOX/"
cd "$SANDBOX"

step "bun install --frozen-lockfile"
bun install --frozen-lockfile

for script in check:latest audit typecheck lint test build build-storybook; do
  step "bun run $script"
  bun run "$script"
done

step "serve the production build on $BASE_URL"
if curl -s "$BASE_URL" >/dev/null; then
  echo "✗ something already answers on port $PORT. Stop it or set SMOKE_PORT." >&2
  exit 1
fi
bunx vite preview --port "$PORT" --strictPort > preview.log 2>&1 &
SERVER_PID=$!
for _ in {1..30}; do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    cat preview.log
    echo "✗ vite preview exited. Is port $PORT free? Set SMOKE_PORT to use another." >&2
    exit 1
  fi
  if curl -fs "$BASE_URL" >/dev/null; then break; fi
  sleep 0.5
done
kill -0 "$SERVER_PID"

step "check the page, its script and the sample API"
curl -fs "$BASE_URL/" -o served-index.html
grep -q '<div id="root">' served-index.html
SCRIPT_PATH="$(grep -o '/assets/index-[^"]*\.js' dist/index.html | head -n 1)"
test -n "$SCRIPT_PATH"
curl -fs "$BASE_URL$SCRIPT_PATH" -o served-bundle.js
test -s served-bundle.js
SPLIT_CHUNKS=()
for chunk in dist/assets/*.js; do
  if [[ "$chunk" != "dist$SCRIPT_PATH" ]]; then SPLIT_CHUNKS+=("$chunk"); fi
done
if (( ${#SPLIT_CHUNKS[@]} == 0 )); then
  echo '✗ the build has no split chunks. Is autoCodeSplitting on?' >&2
  exit 1
fi
grep -l 'react.memo_cache_sentinel' "${SPLIT_CHUNKS[@]}" >/dev/null ||
  { echo '✗ no split chunk has React Compiler output' >&2; exit 1; }
curl -fs "$BASE_URL/api/projects.json" -o served-projects.json
grep -q '"projects"' served-projects.json

printf '\n✓ template smoke test passed\n'
