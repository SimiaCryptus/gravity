#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORKSPACE_ROOT="$(cd "$DIR/../../../../.." && pwd)"
PLUGIN_CLI="$WORKSPACE_ROOT/Games/.agents/skills/hyperframes/scripts/plugin-cli.mjs"

resolve_hf() {
  if [[ -n "${HF_BIN:-}" && -x "$HF_BIN" ]]; then
    echo "$HF_BIN"
    return 0
  fi
  if command -v hyperframes >/dev/null 2>&1; then
    command -v hyperframes
    return 0
  fi
  local cached
  cached="$(ls -1 "$HOME"/.npm/_npx/*/node_modules/.bin/hyperframes 2>/dev/null | head -n 1 || true)"
  if [[ -n "$cached" && -x "$cached" ]]; then
    echo "$cached"
    return 0
  fi
  return 1
}

run_hf() {
  local bin
  if bin="$(resolve_hf)"; then
    "$bin" "$@"
  elif [[ -f "$PLUGIN_CLI" ]]; then
    node "$PLUGIN_CLI" "$@"
  else
    echo "[main-video] Error: hyperframes CLI not found." >&2
    exit 1
  fi
}

cd "$DIR"
node build-composition.mjs
run_hf check --json
OUT_PATH="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("trailer.config.json","utf8")).outputPath || "../demo.mp4")')"
run_hf render --output "$OUT_PATH"
echo "[main-video] Rendered $OUT_PATH"
