#!/bin/sh
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
TARGET_LINK="$HOME/.gemini/config/plugins/antigravity-custom"
DATA_DIR="$HOME/.gemini/antigravity/sidecar_data/antigravity-custom"
PID_FILE="$DATA_DIR/daemon.pid"
PURGE_DATA=0

for arg in "$@"; do
  case "$arg" in
    --purge-data)
      PURGE_DATA=1
      ;;
  esac
done

if [ -L "$TARGET_LINK" ]; then
  unlink "$TARGET_LINK"
  echo "[antigravity-custom] Removed plugin symlink: $TARGET_LINK"
elif [ -e "$TARGET_LINK" ]; then
  echo "[antigravity-custom] Refusing to remove non-symlink path: $TARGET_LINK" >&2
  exit 1
else
  echo "[antigravity-custom] Plugin symlink not present: $TARGET_LINK"
fi

if [ -f "$PID_FILE" ]; then
  OLD_PID="$(cat "$PID_FILE" 2>/dev/null || true)"
  if [ -n "$OLD_PID" ] && kill -0 "$OLD_PID" >/dev/null 2>&1; then
    kill -TERM "$OLD_PID" >/dev/null 2>&1 || true
    i=0
    while kill -0 "$OLD_PID" >/dev/null 2>&1 && [ "$i" -lt 15 ]; do
      sleep 0.1
      i=$((i + 1))
    done
  fi
  rm -f "$PID_FILE"
fi

pkill -TERM -fi "antigravity-custom/src/daemon.mjs" >/dev/null 2>&1 || true

# Ensure any open Antigravity window restores stock DOM immediately
NODE_BIN=""
for candidate in \
  "$HOME/.local/share/fnm/aliases/default/bin/node" \
  "/opt/homebrew/bin/node" \
  "/usr/local/bin/node"
do
  if [ -x "$candidate" ]; then
    NODE_BIN="$candidate"
    break
  fi
done
if [ -z "$NODE_BIN" ] && command -v node >/dev/null 2>&1; then
  NODE_BIN="$(command -v node)"
fi
if [ -n "$NODE_BIN" ]; then
  "$NODE_BIN" "$ROOT_DIR/src/cli.mjs" unmount >/dev/null 2>&1 || true
fi

if [ "$PURGE_DATA" -eq 1 ] && [ -d "$DATA_DIR" ]; then
  rm -rf "$DATA_DIR"
  echo "[antigravity-custom] Removed local config data: $DATA_DIR"
fi

echo "[antigravity-custom] Uninstalled cleanly. Antigravity.app was never modified."
echo "Relaunch Antigravity normally to return to 100% stock state."
