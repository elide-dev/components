#!/usr/bin/env bash
# Make sure a dedicated Windows Chrome is running with a DevTools port, from WSL.
#
#   win-chrome-cdp                  start it if needed and print the browser URL
#   win-chrome-cdp <command...>     start it if needed, then exec the command
#
# The instance uses its own profile directory. Chrome ignores the debugging
# port on a default profile and hands the tab to the browser already running.
# Requires WSL mirrored networking so Windows localhost is reachable.
#
# Overrides: WIN_CHROME_CDP_PORT, WIN_CHROME, WIN_CHROME_PROFILE (a Windows path).
set -euo pipefail

port=${WIN_CHROME_CDP_PORT:-9333}
url=http://127.0.0.1:$port
chrome=${WIN_CHROME:-/mnt/c/Program Files/Google/Chrome/Application/chrome.exe}

up() { curl -fsS -m 2 "$url/json/version" >/dev/null 2>&1; }

if ! up; then
  [[ -x $chrome ]] || { echo "win-chrome-cdp: no Chrome at $chrome (set WIN_CHROME)" >&2; exit 1; }
  profile=${WIN_CHROME_PROFILE:-}
  if [[ -z $profile ]]; then
    # Run from a Windows directory: cmd.exe refuses a UNC working directory.
    base=$(cd /mnt/c && /mnt/c/Windows/System32/cmd.exe /d /c 'echo %LOCALAPPDATA%' 2>/dev/null | tr -d '\r')
    [[ $base == ?:\\* ]] || { echo "win-chrome-cdp: could not read %LOCALAPPDATA% (set WIN_CHROME_PROFILE)" >&2; exit 1; }
    profile="$base\\ChromeDevToolsProfile"
  fi
  # Detach every stream of the whole subshell. The relay process lives as long
  # as Chrome does, and an inherited pipe would keep the caller's reader waiting.
  (cd /mnt/c && exec setsid nohup "$chrome" "--remote-debugging-port=$port" "--user-data-dir=$profile" \
    --no-first-run --no-default-browser-check about:blank &) </dev/null >/dev/null 2>&1
  for _ in $(seq 20); do up && break; sleep 0.5; done
  up || { echo "win-chrome-cdp: Chrome did not open $url" >&2; exit 1; }
fi

# Keep stdout clean when wrapping a stdio server.
if (( $# )); then exec "$@"; fi
echo "$url"
