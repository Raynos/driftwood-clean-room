#!/usr/bin/env bash
# The story run (rubric P7): a fresh save played from the title screen to the ending card by real
# input only, in one layout, and every place it sticks named.
#
#   tools/storyrun.sh [--layout phone|desktop] [--cap MINUTES] [--stuck SECONDS] [--keep] [--resume]
#
# - serves a `git archive HEAD` copy of the game (never the working tree, so other lanes' unsaved
#   edits are not what is judged) on port 5417 (STORYRUN_PORT; the next free port if it is taken)
# - opens it in a headless, muted agent-browser (phone: 402x874 touch; desktop: 1440x900), clears
#   the save, taps the title's play button, lets the sail-in play
# - evals tools/bots/story.js, the player: it reads window.__dw to decide and acts only through
#   key, touch and pointer events (see the head of that file); no teleports, no flags, no state writes
# - logs each main-quest step with game time and wall time to docs/look/storyrun/<layout>/run.log
# - screenshots every quest turn-in (and the first death, and the ending) into docs/look/storyrun/<layout>/
# - the browser keeps a profile on disk, so if it dies (another tool closing every session) it reopens
#   on the run's own autosave and continues through the title's Continue: still no forged state
# - exits 0 at the ending card; 1 naming the step where it stuck; 2 when the cap runs out
#
# Never --headed, never ?sound: the game is silent under automation and the browser is muted.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"
LAYOUT=phone; CAP=300; STUCK=900; KEEP=0
while [ $# -gt 0 ]; do
  case "$1" in
    --layout) LAYOUT=$2; shift 2;;
    --cap) CAP=$2; shift 2;;
    --stuck) STUCK=$2; shift 2;;
    --keep) KEEP=1; shift;;
    --resume) RESUME=1; shift;;
    --lab) LAB=$2; shift 2;;     # a trial, not the proof: its own scratch dir, shots and log stay out of docs/
    --save) FROM=$2; shift 2;;   # with --lab: start from this save file (a forged save is fine for a trial)  # pick up this layout's run from its own last save (after the driver itself was stopped)
    *) echo "unknown arg $1" >&2; exit 64;;
  esac
done
[ "$LAYOUT" = phone ] || [ "$LAYOUT" = desktop ] || { echo "--layout phone|desktop" >&2; exit 64; }

SCR="${STORYRUN_SCRATCH:-/private/tmp/claude-501/s/041042624194/scratchpad/storyrun}"
RUN=$LAYOUT; [ -n "${LAB:-}" ] && RUN="lab-$LAB"
TREE="$SCR/$RUN/tree"
OUT="$REPO/docs/look/storyrun/$LAYOUT"; [ -n "${LAB:-}" ] && OUT="$SCR/$RUN/out"
LOG="$OUT/run.log"
SAVE="$SCR/$RUN/save.json"; CARRY="$SCR/$RUN/carry.json"; [ "${RESUME:-0}" = 1 ] || rm -f "$SAVE" "$CARRY"
mkdir -p "$OUT" "$SCR/$RUN"
if [ -n "${FROM:-}" ]; then [ -n "${LAB:-}" ] || { echo "--save only with --lab" >&2; exit 64; }; cp "$FROM" "$SAVE"; RESUME=1; date +%s > "$SCR/$RUN/t0"; fi
if [ "${RESUME:-0}" != 1 ]; then rm -f "$OUT"/*.jpg "$OUT"/*.png; : > "$LOG"; fi
say() { echo "$(date '+%H:%M:%S') $*" | tee -a "$LOG"; }

# ---- the game, as committed
rm -rf "$TREE"; mkdir -p "$TREE"
( cd "$REPO" && git archive HEAD | tar -x -C "$TREE" )
ln -s "$REPO/node_modules" "$TREE/node_modules"
HEAD_SHA=$(cd "$REPO" && git rev-parse --short HEAD)
PORT="${STORYRUN_PORT:-5417}"
while lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; do PORT=$((PORT + 1)); done
( cd "$TREE" && DW_PORT=$PORT nohup npx vite --port "$PORT" --strictPort > "$SCR/$RUN/vite.log" 2>&1 & echo $! > "$SCR/$RUN/vite.pid" )
for _ in $(seq 1 40); do curl -sf "http://localhost:$PORT/" >/dev/null && break; sleep 0.5; done
say "storyrun $LAYOUT: HEAD $HEAD_SHA served from $TREE on port $PORT"

# ---- the browser: headless and muted, always
export AGENT_BROWSER_SESSION="storyrun-$RUN-$(date +%s)"  # a fresh daemon for each driver start
# its own daemon namespace: another tool's "agent-browser close --all" does not reach this run
export AGENT_BROWSER_NAMESPACE="storyrun"
# a fresh temporary profile each launch: the run carries its own autosave across a lost page itself
# (a persistent profile left the desktop page blank on every reopen once it had been killed a few times)
unset AGENT_BROWSER_PROFILE
agent-browser close >/dev/null 2>&1
export AGENT_BROWSER_ARGS="--disable-background-timer-throttling,--disable-backgrounding-occluded-windows,--disable-renderer-backgrounding,--use-mock-keychain,--password-store=basic,--mute-audio"
# every browser call is bounded: a browser killed mid-call must not hang the run
ab() { gtimeout 40 agent-browser "$@"; }
abv() { gtimeout 25 agent-browser eval "$1" 2>/dev/null | tail -1; }
if [ "$LAYOUT" = phone ]; then URL="http://localhost:$PORT/?touch"; else URL="http://localhost:$PORT/"; fi
cleanup() {
  kill "$(cat "$SCR/$RUN/vite.pid" 2>/dev/null)" 2>/dev/null
  pkill -f "vite --port $PORT --strictPort" 2>/dev/null
  [ "$KEEP" = 1 ] || ab close >/dev/null 2>&1
}
trap cleanup EXIT

SHOTN=0
shot() { # name -> docs/look/storyrun/<layout>/NN-name.jpg
  SHOTN=$((SHOTN + 1))
  local f; f=$(printf '%s/%02d-%s' "$OUT" "$SHOTN" "$1")
  ab screenshot "$f.png" >/dev/null 2>&1 && sips -s format jpeg -s formatOptions 82 "$f.png" --out "$f.jpg" >/dev/null 2>&1 && rm -f "$f.png"
  say "shot $(basename "$f").jpg"
}

open_game() { # $1 = fresh | continue
  local k=0
  until [ "$(ab get url 2>/dev/null | tail -1)" = "$URL" ] || [ $k -gt 4 ]; do ab open "$URL" >/dev/null 2>&1; sleep 1; k=$((k + 1)); done
  if [ "$LAYOUT" = phone ]; then ab set viewport 402 874 2 >/dev/null; else ab set viewport 1440 900 >/dev/null; fi
  if [ "$1" = fresh ]; then abv "localStorage.clear(); sessionStorage.clear(); setTimeout(()=>location.reload(),30); 'cleared'" >/dev/null; sleep 2; fi
  # a lost browser takes recent storage with it: put back the run's own last save, copied out as it played
  if [ "$1" = continue ] && [ -s "$SAVE" ]; then
    abv "localStorage.setItem('driftwood-save-v1', $(python3 -c 'import json,sys; print(json.dumps(open(sys.argv[1]).read()))' "$SAVE")); setTimeout(()=>location.reload(),30); 'restored'" >/dev/null; sleep 2
  fi
  local n=0
  until [ "$(abv "document.querySelector('.play')&&document.querySelector('.play').offsetParent?1:0")" = "1" ] || [ $n -gt 120 ]; do sleep 1; n=$((n + 1)); done
  [ $n -gt 120 ] && { say "FAIL: the title never showed its play button"; return 1; }
  # continuing: the title must hold the run's own save, or its button starts a new game
  local have; have=$(abv "(localStorage.getItem('driftwood-save-v1')||'').length" | tr -dc '0-9')
  if [ "$1" = continue ] && [ -s "$SAVE" ] && [ "${have:-0}" -lt 100 ]; then
    say "FAIL: the run's save did not reach the page; not starting a new game"; return 1
  fi
  sleep 1
  [ "$1" = fresh ] && shot title
  ab click ".play" >/dev/null 2>&1   # a real click on the title's button
  n=0
  until [ "$(abv "window.__dw&&__dw.front.state")" = '"play"' ] || [ $n -gt 90 ]; do sleep 1; n=$((n + 1)); done
  [ $n -gt 90 ] && { say "FAIL: never reached play from the title (state $(abv "window.__dw&&__dw.front.state"))"; return 1; }
  local carry='null'; [ "$1" = continue ] && [ -s "$CARRY" ] && carry=$(cat "$CARRY")
  abv "window.__layout='$LAYOUT'; window.__stuckS=$STUCK; window.__srCarry=$carry; $(cat "$HERE/bots/story.js")" >/dev/null
  [ "$(abv "window.__sr?1:0")" = "1" ] || { say "FAIL: the story bot did not start"; return 1; }
  return 0
}

_ok=0; HOW=fresh
if [ "${RESUME:-0}" = 1 ] && [ -s "$SAVE" ]; then HOW=continue; SHOTN=$(find "$OUT" -name '*.jpg' | wc -l | tr -d ' '); fi
for _try in 1 2 3 4 5 6 7 8 9 10; do
  if open_game $HOW; then _ok=1; break; fi
  say "start attempt $_try failed; closing the browser and trying again"
  ab close >/dev/null 2>&1; pkill -f "storyrun/$RUN/profile" 2>/dev/null; sleep $((5 + _try * 10))
done
[ $_ok = 1 ] || exit 1
if [ $HOW = fresh ]; then say "playing from a fresh save ($LAYOUT)"; date +%s > "$SCR/$RUN/t0"; else say "driver restarted: playing on from the run's own save ($LAYOUT)"; fi
T0=$(cat "$SCR/$RUN/t0" 2>/dev/null || date +%s); SEEN=0; RESUMES=0; RC=2; SAVED=0
while :; do
  sleep 1
  NOW=$(date +%s)
  if [ $((NOW - T0)) -gt $((CAP * 60)) ]; then say "CAP: $CAP minutes ran out at $(abv "__sr.step") ($(abv "__sr.state"))"; shot cap; RC=2; break; fi
  ST=$(abv "window.__sr?JSON.stringify({n:__sr.log.length,shot:__sr.shotReq,end:__sr.ending,done:__sr.done,stuck:__sr.stuck}):'none'")
  # a shot asked for is taken before anything else (the death card gets you up by itself after 6 s)
  REQ0=$(printf '%s' "$ST" | sed -n 's/.*\\"shot\\":\\"\([^\\]*\)\\".*/\1/p')
  if [ -n "$REQ0" ]; then shot "$REQ0"; abv "__sr.shotReq=null; 1" >/dev/null; fi
  # copy the game's own autosave and the player's tally out of the browser every ~15 s
  if [ $((NOW - SAVED)) -ge 15 ] && [ "$ST" != '"none"' ] && [ -n "$ST" ]; then
    SV=$(abv "JSON.stringify([localStorage.getItem('driftwood-save-v1'), JSON.stringify({gameT:__dw.game.time+__sr.gOff,deaths:__sr.deaths,tele:__sr.tele,dodges:__sr.dodges,bossRuns:__sr.bossRuns,footBlock:__sr.R.footBlock,wedges:__sr.R.wedges,badWhistle:__sr.R.badWhistle})])")
    printf '%s' "$SV" | python3 -c 'import json,sys
v=json.loads(json.loads(sys.stdin.read()))
# never step back: a save with fewer main quests done (a fresh game after a failed restore) is not kept
def done(t):
    try: return sum(1 for k, q in json.loads(t)["quests"]["quests"].items() if k.startswith("mq") and q["s"] == "done")
    except Exception: return -1
try: old = open(sys.argv[1]).read()
except Exception: old = ""
if v[0] and done(v[0]) >= done(old): open(sys.argv[1],"w").write(v[0])
elif v[0]: sys.stderr.write("kept the run's save: the page's has fewer quests done\n")
open(sys.argv[2],"w").write(v[1])' "$SAVE" "$CARRY" 2>/dev/null && SAVED=$NOW
  fi
  if [ "$ST" = '"none"' ] || [ -z "$ST" ]; then
    RESUMES=$((RESUMES + 1))
    say "the browser lost the page (url $(ab get url 2>/dev/null)); resuming from the run's own save (#$RESUMES)"
    [ $RESUMES -gt 80 ] && { say "FAIL: too many browser losses"; RC=1; break; }
    SEEN=0
    ok=0
    for _try in 1 2 3 4 5 6 7 8 9 10; do
      if open_game continue; then ok=1; break; fi
      say "resume attempt $_try failed; closing the browser and trying again"
      ab close >/dev/null 2>&1; pkill -f "storyrun/$RUN/profile" 2>/dev/null; sleep $((5 + _try * 10))
    done
    [ $ok = 1 ] || { RC=1; break; }
    continue
  fi
  N=$(echo "$ST" | sed -E 's/.*\\"n\\":([0-9]+).*/\1/')
  if [ "$N" -gt "$SEEN" ] 2>/dev/null; then
    abv "JSON.stringify(__sr.log.slice($SEEN).join('\n'))" | python3 -c 'import json,sys; print(json.loads(json.loads(sys.stdin.read())))' | tee -a "$LOG"
    SEEN=$N
  fi
  # desktop: the bot asks for the mouse; a real click on the canvas takes the pointer lock
  if [ "$LAYOUT" = desktop ] && [ "$(abv "__sr.lockReq&&!__dw.game.input.pointerLocked&&!__dw.game.quests.dialog?1:0")" = 1 ]; then
    ab mouse move 720 330 >/dev/null 2>&1; ab mouse down >/dev/null 2>&1; ab mouse up >/dev/null 2>&1; abv "__sr.lockReq=false; 1" >/dev/null
  fi
  REQ=$(abv "__sr.shotReq||''" | tr -d '"')
  if [ -z "$REQ" ] && [ "$(abv "__sr.reloadReq?1:0")" = 1 ]; then say "the hero is wedged: reloading the page as a player would"; abv "setTimeout(()=>location.reload(),50); 1" >/dev/null; sleep 3; continue; fi
  if [ -n "$REQ" ]; then sleep 0.3; shot "$REQ"; abv "__sr.shotReq=null; 1" >/dev/null; fi
  case "$ST" in *'\"end\":true'*)
    sleep 6; shot ending-lines
    for _ in $(seq 1 40); do [ "$(abv "(()=>{const f=document.querySelector('.ending .fin');return f&&getComputedStyle(f).opacity>0.9?1:0})()")" = 1 ] && break; sleep 2; done
    sleep 1; shot ending-card; say "ENDING CARD reached in $(( ($(date +%s) - T0) / 60 )) min wall, game time $(abv "Math.round(__dw.game.time+__sr.gOff)")s, deaths $(abv "__sr.deaths"), resumes $RESUMES"; RC=0; break;;
  esac
  case "$ST" in *'\"stuck\":\"'*)
    shot stuck; say "STUCK at: $(abv "__sr.stuck")"; RC=1; break;;
  esac
done
abv "JSON.stringify(__sr.log.slice($SEEN).join('\n'))" 2>/dev/null | python3 -c 'import json,sys; print(json.loads(json.loads(sys.stdin.read())))' 2>/dev/null | tee -a "$LOG"
exit $RC
