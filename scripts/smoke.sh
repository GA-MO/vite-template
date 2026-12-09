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
rsync -a --exclude .git --exclude node_modules --exclude dist --exclude storybook-static \
  --exclude .twin-scratch --exclude .claude "$REPO_ROOT/" "$SANDBOX/"
cd "$SANDBOX"

step "bun install --frozen-lockfile"
bun install --frozen-lockfile

for script in typecheck lint test build build-storybook; do
  step "bun run $script"
  bun run "$script"
done

step "serve the production build on $BASE_URL"
bunx vite preview --port "$PORT" --strictPort >/dev/null 2>&1 &
SERVER_PID=$!
for _ in {1..30}; do
  if curl -fs "$BASE_URL" >/dev/null; then break; fi
  sleep 0.5
done

step "check the page and the sample API"
curl -fs "$BASE_URL/" | grep -q '<div id="root">'
curl -fs "$BASE_URL/api/projects.json" | grep -q '"projects"'

printf '\n✓ template smoke test passed\n'
