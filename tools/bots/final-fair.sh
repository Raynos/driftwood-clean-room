#!/usr/bin/env bash
# Old Hunger from the level-19 save, fought by final-bot.js. Args: <skill 0..1> <coconuts> [melee weapon id]
# e.g.  tools/bots/final-fair.sh 0.6 15
# Overwrites the save in the automation browser's own profile, never a real player's. Needs the dev server up (npm run dev).
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
export AGENT_BROWSER_SESSION="${AGENT_BROWSER_SESSION:-driftwood}"
PORT="${DW_PORT:-5391}"
ab() { agent-browser "$@"; }
ab open "http://localhost:$PORT/?touch&nt" >/dev/null 2>&1
ab eval "$(cat "$HERE/saves/level19-final.js")" >/dev/null
ab open "http://localhost:$PORT/?touch&nt&v=$(date +%s)" >/dev/null 2>&1
ab set viewport 402 874 2 >/dev/null
ab wait 9000 >/dev/null
ab eval "(()=>{const p=__dw.game.progress; window.__skill=$1; const n=$2-p.count('coconut'); if(n>0) p.give('coconut',n); if('${3:-}') p.equip('melee','${3:-}'); return JSON.stringify([p.count('coconut'), p.melee, p.sheet.level, p.sheet.maxHp])})()" | tail -1
ab eval "$(cat "$HERE/final-bot.js")" >/dev/null
n=0
until [ "$(ab eval "(window.__fin.won||window.__fin.ending)?1:0" | tail -1)" = "1" ] || [ $n -gt 80 ]; do ab wait 4000 >/dev/null; n=$((n+1)); done
ab eval "JSON.stringify({t:Math.round((performance.now()-__fin.t0)/1000), deaths:__fin.deaths, phases:__fin.phases, potions:__fin.potions, left:__dw.game.progress.count('coconut'), taken:__fin.taken, dodges:__fin.dodges, tele:__fin.tele, by:__fin.by, won:__fin.won, ending:__fin.ending, log:__fin.log.filter(x=>!/potion/.test(x)).slice(-16)})" | tail -1
