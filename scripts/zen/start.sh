#!/bin/sh
set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
export PATH="$root/node_modules/.bin:$PATH" SE_OFFLINE=true
exec node "$root/dist.moz/index.js" --firefox-path "$root/scripts/zen/Contents/MacOS/zen" \
  --pref zen.welcome-screen.seen=true --pref zen.urlbar.open-on-startup=false "$@"
