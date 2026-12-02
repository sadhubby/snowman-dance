#!/usr/bin/env bash
# Screenshot the page with headless Chrome.  tools/shot.sh <out.png> <width> <height> [query]
# e.g. tools/shot.sh out/a.png 1920 1080 "vt=63&nointro"
set -e
cd "$(dirname "$0")/.."
OUT=$1; W=$2; H=$3; Q=${4:-nointro}
google-chrome --headless=new --disable-gpu --hide-scrollbars --no-first-run --no-default-browser-check \
  --user-data-dir="${CLAUDE_JOB_DIR:-/tmp}/tmp/chrome-prof" \
  --window-size=$W,$H --virtual-time-budget=1500 --screenshot="$OUT" "file://$PWD/index.html?$Q" >/dev/null 2>&1
