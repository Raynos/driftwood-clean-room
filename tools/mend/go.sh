#!/bin/bash
# Build the tree as it is now, then shoot it when a slot is free: tools/mend/go.sh <name> <shoot.mjs arguments...>
cd "$(dirname "$0")/../.." || exit 1
n="$1"; shift
node tools/mend/shoot.mjs --snap "$n" && tools/slot.sh node tools/mend/shoot.mjs --tree "snap:$n" "$@"
code=$?; rm -rf "tmp/polish/trees/snap-$n"; exit $code
