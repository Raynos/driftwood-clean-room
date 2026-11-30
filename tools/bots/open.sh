#!/usr/bin/env bash
# Open the running dev server at iPhone 17 Pro size in one reusable browser session.
# Start the game first (npm run dev). Arg 1: query string (default touch&nt). Close with: agent-browser close
set -u
export AGENT_BROWSER_SESSION="${AGENT_BROWSER_SESSION:-driftwood}"
PORT="${DW_PORT:-5391}"
agent-browser open "http://localhost:$PORT/?${1:-touch&nt}&v=$(date +%s)" >/dev/null 2>&1
agent-browser set viewport 402 874 2 >/dev/null
agent-browser wait 8000 >/dev/null
