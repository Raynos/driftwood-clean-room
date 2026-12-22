#!/usr/bin/env bash
# A boss fought in the real game through the real buttons (real-boss.js). Needs a dev server: DW_PORT (default 5391).
# Args: <boss id, or echo:<boss id> for the level 20 rematch> [runs 5] [skill 0.6] [seed 1] [difficulty normal] [melee weapon]
#   DW_PORT=5483 tools/slot.sh tools/bots/real-boss.sh pearlWarden 10 0.6
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
export AGENT_BROWSER_SESSION="${AGENT_BROWSER_SESSION:-driftwood-real}"
PORT="${DW_PORT:-5391}"
BOSS=$1; RUNS=${2:-5}; SKILL=${3:-0.6}; SEED=${4:-1}; DIFF=${5:-normal}; WEAPON=${6:-}
# (beating Old Hunger opens the ending, and beating Captain Scuttle ends his quest: each of their runs gets a page of its own)
if { [ "$BOSS" = oldHunger ] || [ "$BOSS" = captainScuttle ]; } && [ "$RUNS" -gt 1 ]; then
  for i in $(seq "$RUNS"); do "$0" "$BOSS" 1 "$SKILL" $((SEED + i * 13)) "$DIFF" $WEAPON; done
  exit 0
fi
agent-browser open "http://127.0.0.1:$PORT/?nt&new" >/dev/null 2>&1
agent-browser wait 11000 >/dev/null
agent-browser eval "$(cat "$HERE/real-boss.js")" >/dev/null
agent-browser eval "(()=>{window.__realOut=null; __realBoss({boss:'$BOSS',runs:$RUNS,skill:$SKILL,seed:$SEED,difficulty:'$DIFF',weapon:'$WEAPON'||undefined}).then(r=>window.__realOut=r,e=>window.__realOut='ERROR '+(e&&e.stack||e)); return 'go'})()" >/dev/null
n=0
until [ "$(agent-browser eval "window.__realOut?1:0" 2>/dev/null | tail -1)" = "1" ] || [ $n -gt 300 ]; do agent-browser wait 3000 >/dev/null 2>&1; n=$((n+1)); done
agent-browser eval "window.__realOut" | tail -1 | sed 's/\\"/"/g'
agent-browser errors 2>/dev/null | head -5
agent-browser close >/dev/null
