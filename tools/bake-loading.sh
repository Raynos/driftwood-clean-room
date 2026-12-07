#!/usr/bin/env bash
# Re-bake the loading screen's key art (public/boot/loading-p.jpg, public/boot/loading-l.jpg)
# from the game's own title camera, so the loading screen and the live title are one picture
# (bible §10.8: run it after every look commit). With a dev server up:
#
#   npx vite --port 5412 --strictPort &
#   BAKE_PORT=5412 BAKE_SESSION=laneU tools/bake-loading.sh
#
# `?bake=1` loads a fresh beach, holds the title's camera on its first pose and shows no words
# (src/front/front.ts); the loading screen lays the same logo over the still.
set -euo pipefail
cd "$(dirname "$0")/.."
export AGENT_BROWSER_SESSION="${BAKE_SESSION:-driftwood-bake}"
BASE="http://localhost:${BAKE_PORT:-5391}/"
shot() { # name width height scale quality
  agent-browser set viewport "$2" "$3" "$4" >/dev/null
  agent-browser open "${BASE}?nt" >/dev/null
  agent-browser eval "localStorage.clear(); 1" >/dev/null
  agent-browser open "${BASE}?bake=1&tier=desktop" >/dev/null
  agent-browser wait --fn "window.__dw !== undefined && !document.getElementById('boot')" >/dev/null
  # let the clouds, the gulls and the sea settle into the frame
  agent-browser wait 3500 >/dev/null
  agent-browser screenshot "$PWD/public/boot/$1.png" >/dev/null
  # a JPEG small enough for the first paint
  sips -s format jpeg -s formatOptions "$5" "public/boot/$1.png" --out "public/boot/$1.jpg" >/dev/null
  rm "public/boot/$1.png"
  echo "baked: public/boot/$1.jpg ($(du -k "public/boot/$1.jpg" | cut -f1) KB)"
}
mkdir -p public/boot
shot loading-p 402 874 2 66
shot loading-l 1600 900 1 72
agent-browser eval "localStorage.clear(); 1" >/dev/null
agent-browser close >/dev/null
