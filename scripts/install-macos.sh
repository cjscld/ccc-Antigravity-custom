#!/bin/sh
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT_DIR="$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)"
PLUGIN_DIR="$HOME/.gemini/config/plugins"
TARGET_LINK="$PLUGIN_DIR/antigravity-custom"

mkdir -p "$PLUGIN_DIR"

if [ -L "$TARGET_LINK" ]; then
  CURRENT_DEST="$(readlink "$TARGET_LINK")"
  if [ "$CURRENT_DEST" = "$ROOT_DIR" ]; then
    echo "[antigravity-custom] Already linked: $TARGET_LINK -> $ROOT_DIR"
  else
    echo "[antigravity-custom] Symlink already exists pointing elsewhere: $CURRENT_DEST" >&2
    echo "Remove it manually or run uninstall-macos.sh first." >&2
    exit 1
  fi
elif [ -e "$TARGET_LINK" ]; then
  echo "[antigravity-custom] Path already exists and is not a symlink: $TARGET_LINK" >&2
  exit 1
else
  ln -s "$ROOT_DIR" "$TARGET_LINK"
  echo "[antigravity-custom] Linked plugin: $TARGET_LINK -> $ROOT_DIR"
fi

echo ""
echo "Next step (non-invasive, zero app.asar modification):"
echo "  $ROOT_DIR/scripts/launch-macos.sh --relaunch"
echo ""
echo "To inspect status or switch translation mode:"
echo "  node $ROOT_DIR/src/cli.mjs status"
echo "  node $ROOT_DIR/src/cli.mjs mode local   # default (offline)"
echo "  node $ROOT_DIR/src/cli.mjs mode google  # opt-in keyless"
echo "  node $ROOT_DIR/src/cli.mjs mode openai  # opt-in API key"
