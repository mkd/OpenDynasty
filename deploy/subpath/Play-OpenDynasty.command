#!/bin/bash
# SPDX-License-Identifier: AGPL-3.0-only
# Local Mac preview. It never uses SSH, the production archive or its credentials.
set -euo pipefail
cd "$(dirname "$0")"
if [[ ! -f server/index.mjs && -f ../../server/index.mjs ]]; then cd ../..; fi
if [[ ! -f dist/index.html || ! -f server/index.mjs ]]; then
  echo "Use the prebuilt preview folder or run npm run build in your checkout first." >&2
  exit 1
fi
runtime=""
for candidate in "$(command -v node || true)" /opt/homebrew/bin/node /usr/local/bin/node \
  "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"; do
  [[ -x "$candidate" ]] || continue
  if "$candidate" -e 'const [major,minor]=process.versions.node.split(".").map(Number);process.exit(major>24||major===24&&minor>=15?0:1)' 2>/dev/null; then
    runtime=$candidate
    break
  fi
done
if [[ -z "$runtime" ]]; then echo "The preview needs Node.js 24.15 or later." >&2; exit 1; fi
if [[ "${1:-}" == --mars ]]; then exec "$runtime" deploy/subpath/mars-preview.mjs; fi
export OD_BIND=127.0.0.1 OD_PORT=5193 OD_PREVIEW_WORLD=1 OD_ORIGIN='' OD_COOKIE_PATH=/api/ OD_GUEST=1 OD_SIGNUP=1
export OD_DATA_DIR="${OD_PREVIEW_DATA:-$HOME/Library/Application Support/OpenDynasty/Preview-1.1}"
url="http://$OD_BIND:$OD_PORT/"
open_preview() {
  echo "Play locally at $url"
  if [[ "${OD_NO_OPEN:-0}" != 1 && -x /usr/bin/open ]]; then /usr/bin/open "$url" || true; fi
}
same_build() {
  curl -q --noproxy '*' -fsS --max-time 2 "$url" 2>/dev/null | cmp -s - dist/index.html
}
if same_build; then open_preview; exit 0; fi
echo "OpenDynasty 1.1.1 · The Living World · Solo → Living Frontiers"
echo "Keep this window open while you play. Press Control-C to stop."
"$runtime" server/index.mjs &
pid=$!
trap 'kill -TERM "$pid" 2>/dev/null || true' EXIT
trap 'exit 0' INT TERM HUP
for ((i=0;i<100;i++)); do
  kill -0 "$pid" 2>/dev/null || { wait "$pid"; exit 1; }
  if same_build; then
    open_preview
    wait "$pid"
    trap - EXIT
    exit 0
  fi
  sleep .1
done
echo "Could not start the preview on port $OD_PORT." >&2
exit 1
