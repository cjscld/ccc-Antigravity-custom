#!/bin/sh
set -eu

APP_PATH="${ANTIGRAVITY_APP_PATH:-/Applications/Antigravity.app}"
PORT="${ANTIGRAVITY_CUSTOM_CDP_PORT:-0}"
RELAUNCH=0

for arg in "$@"; do
  case "$arg" in
    --relaunch)
      RELAUNCH=1
      ;;
    --port=*)
      PORT="${arg#--port=}"
      ;;
    -h|--help)
      cat <<'EOF'
Usage: launch-macos.sh [--relaunch] [--port=0]

Launches Google Antigravity on macOS with --remote-debugging-port=<port>
without modifying Antigravity.app or app.asar.

Options:
  --relaunch   Gracefully asks a running Antigravity instance to quit before launching.
  --port=N     CDP debugging port (default: 0 for automatic ephemeral port).
EOF
      exit 0
      ;;
  esac
done

if [ ! -d "$APP_PATH" ] && [ -d "$HOME/Applications/Antigravity.app" ]; then
  APP_PATH="$HOME/Applications/Antigravity.app"
fi

if [ ! -d "$APP_PATH" ]; then
  echo "[antigravity-custom] Antigravity.app not found at $APP_PATH" >&2
  exit 1
fi

find_main_pid() {
  ps -axo pid=,args= | awk '/\/Contents\/MacOS\/Antigravity([[:space:]]|$)/ && !/Helper/ && !/--type=/ { print $1; exit }'
}

MAIN_PID="$(find_main_pid || true)"
if [ -n "$MAIN_PID" ]; then
  if [ "$RELAUNCH" -eq 1 ]; then
    echo "[antigravity-custom] Requesting Antigravity (pid=$MAIN_PID) to quit gracefully..."
    osascript -e 'tell application "Antigravity" to quit' >/dev/null 2>&1 || true
    i=0
    while kill -0 "$MAIN_PID" >/dev/null 2>&1 && [ "$i" -lt 40 ]; do
      sleep 0.25
      i=$((i + 1))
    done
    if kill -0 "$MAIN_PID" >/dev/null 2>&1; then
      echo "[antigravity-custom] Antigravity is still running. Close it manually and re-run." >&2
      exit 1
    fi
    sleep 0.6
  else
    echo "[antigravity-custom] Antigravity is already running (pid=$MAIN_PID)."
    echo "Quit it first or run: $0 --relaunch"
    exit 0
  fi
fi

echo "[antigravity-custom] Launching $APP_PATH with --remote-debugging-port=$PORT"
open -a "$APP_PATH" --args "--remote-debugging-port=$PORT"
