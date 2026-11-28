#!/bin/sh
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"

find_node() {
  if [ -n "${ANTIGRAVITY_CUSTOM_NODE:-}" ] && [ -x "$ANTIGRAVITY_CUSTOM_NODE" ]; then
    printf '%s\n' "$ANTIGRAVITY_CUSTOM_NODE"
    return 0
  fi

  for candidate in \
    "$HOME/.local/share/fnm/aliases/default/bin/node" \
    "$HOME/.nvm/versions/node"/*/bin/node \
    "/opt/homebrew/bin/node" \
    "/usr/local/bin/node"
  do
    if [ -x "$candidate" ]; then
      printf '%s\n' "$candidate"
      return 0
    fi
  done

  if command -v node >/dev/null 2>&1; then
    command -v node
    return 0
  fi

  return 1
}

NODE_BIN="$(find_node || true)"
if [ -z "$NODE_BIN" ]; then
  echo "[antigravity-custom] Node.js 22+ executable not found." >&2
  exit 1
fi

exec "$NODE_BIN" "$ROOT_DIR/src/daemon.mjs" "$@"
