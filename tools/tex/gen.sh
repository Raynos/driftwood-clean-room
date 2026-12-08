#!/bin/bash
# Paint surface-tile candidates with the codex image tool, through tools/look/codex.sh (browser
# plugins off). See tools/tex/gen.py for the options; prompts are written by tools/tex/prompts.py.
#
#   tools/tex/gen.sh --n 2 --jobs 3 sand grass planks
#   tools/tex/gen.sh --all --n 2
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
python3 "$HERE/prompts.py" > /dev/null
exec python3 "$HERE/gen.py" "$@"
