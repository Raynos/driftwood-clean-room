#!/bin/bash
# Take turns on a shared Mac: run a heavy command (browser run, full test suite, Blender render) in
# one of a few slots shared by every lane, waiting for a free one.
#   tools/slot.sh npx vitest run --maxWorkers=3
#   SLOTS=6 tools/slot.sh node tools/shoot.mjs
# The lock is held by the kernel, so a killed job always frees its slot.
set -u
dir="$HOME/.cache/driftwood-slots"
mkdir -p "$dir"
n="${SLOTS:-6}"
[ $# -gt 0 ] || { sed -n 2,7p "$0"; exit 64; }
# already inside a slot (a queued command that queues again): run on, or four of them would wait for ever
[ -z "${DRIFTWOOD_SLOT:-}" ] || exec "$@"
export DRIFTWOOD_SLOT=1
waited=0
while :; do
  i=1
  while [ "$i" -le "$n" ]; do
    lockf -s -t 0 -k "$dir/slot-$i" "$@"
    code=$?
    # 75 (EX_TEMPFAIL) is lockf saying the slot is taken; anything else is the command's own answer
    [ "$code" -ne 75 ] && exit "$code"
    i=$((i + 1))
  done
  [ "$waited" = 0 ] && echo "slot.sh: all $n slots busy, waiting" >&2
  waited=1
  sleep 3
done
