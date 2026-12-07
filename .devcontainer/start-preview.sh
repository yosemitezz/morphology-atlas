#!/usr/bin/env bash
set -euo pipefail
port=8000
state="${TMPDIR:-/tmp}/morphology-atlas-preview-${UID}"
mkdir -p "$state"
ready() {
  curl --silent --fail --max-time 1 "http://127.0.0.1:$port/shoulder.html" >/dev/null
}
if ready; then exit 0; fi
nohup python3 .devcontainer/preview.py --port "$port" </dev/null >"$state/server.log" 2>&1 &
pid=$!
for attempt in {1..20}; do
  if ready; then
    printf 'Morphology Atlas is ready on port %s\n' "$port"
    exit 0
  fi
  kill -0 "$pid" 2>/dev/null || { cat "$state/server.log" >&2; exit 1; }
  sleep 0.25
done
cat "$state/server.log" >&2
exit 1
