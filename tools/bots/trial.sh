#!/usr/bin/env bash
# One fair boss trial. The scripted player (tools/playbot.js) plays the quests up to <until-quest>; every boss on the
# way is fought by boss-fair.js, which reads attack warnings and rolls clear with probability <skill>.
# Args: <fresh | saves/x.raw> <skill 0..1> <melee weapon id | -> <until-quest> [cap seconds]
# e.g.  tools/bots/trial.sh saves/mq10-level13.raw 0.6 anchor mq11_ember    (Admiral Maw)
#       tools/bots/trial.sh saves/mq12-level16.raw 0.6 - mq13_crown         (the Pearl Warden)
# Run tools/bots/open.sh first. Keep one trial per call: a fight can take minutes.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$HERE/../.."
export AGENT_BROWSER_SESSION="${AGENT_BROWSER_SESSION:-driftwood}"
ab() { agent-browser "$@"; }
SAVE=$1; SKILL=$2; WEAPON=$3; UNTIL=$4; CAP=${5:-240}
if [ "$SAVE" = "fresh" ]; then
  ab eval "(()=>{localStorage.removeItem('driftwood-save-v2'); setTimeout(()=>{location.href='/?touch&nt&v='+Date.now()},50); return 'fresh'})()" | tail -1
else
  # a .raw file is the save as one quoted JSON string, exactly what localStorage holds
  ab eval "(()=>{localStorage.setItem('driftwood-save-v2', $(cat "$HERE/$SAVE")); setTimeout(()=>{location.href='/?touch&nt&v='+Date.now()},50); return 'restored'})()" | tail -1
fi
ab wait 9000 >/dev/null
ab eval "$(cat tools/playbot.js)" >/dev/null
ab eval "$(cat "$HERE/boss-fair.js")" >/dev/null
ab eval "(()=>{window.__skill=$SKILL; window.__weapon='$WEAPON'==='-'?null:'$WEAPON'; window.__cap=$CAP; window.__mainOut=null; __bot.main(300,'$UNTIL').then(r=>window.__mainOut=r); return 'go'})()" >/dev/null
until [ "$(ab eval "(window.__mainOut||(window.__bossRuns&&window.__bossRuns.length&&window.__bossRuns[window.__bossRuns.length-1].t>0))?1:0" | tail -1)" = "1" ]; do ab wait 4000 >/dev/null; done
ab eval "JSON.stringify(window.__bossRuns)" | tail -1
