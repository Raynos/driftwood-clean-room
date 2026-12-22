#!/usr/bin/env bash
# score.sh <outdir> <name>:<before.jpg>:<now.jpg> [...]   compare a change with its targets.
#
# A fresh Codex (tools/look/codex.sh, read-only, browsers off) sees, for each frame NAME, the
# BEFORE capture, the NOW capture and the painted target docs/look/targets/NAME-d.jpg (or
# NAME-p.jpg if the capture's file name ends in -p.jpg and that target exists). It says which of
# the two is closer to the target (form, material, density and dressing only), what got better and
# the biggest gap left. It gives no marks: this room does not grade itself.
#
# Use it before committing a look change: a round whose NOW is not clearly closer than BEFORE on
# the frames it was for is not done. Output: <outdir>/score.md (and score.log).
# Images are copied into a temp folder with neutral names (A/B per frame, order shuffled), so the
# reader is not told which is the new one.
set -euo pipefail
ROOM="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$1"; shift
mkdir -p "$OUT"
WORK="$(mktemp -d)"
KEY="$OUT/key.txt"; : > "$KEY"
imgs=()
list=""
for spec in "$@"; do
  IFS=: read -r name before now <<< "$spec"
  tier=d; case "$now" in *-p.jpg) tier=p;; esac
  target="$ROOM/docs/look/targets/$name-$tier.jpg"
  [ -f "$target" ] || target="$ROOM/docs/look/targets/$name-d.jpg"
  [ -f "$target" ] || { echo "no target for $name" >&2; exit 1; }
  if [ $((RANDOM % 2)) -eq 0 ]; then a="$before"; b="$now"; ka=before; kb=now; else a="$now"; b="$before"; ka=now; kb=before; fi
  cp "$a" "$WORK/$name-A.jpg"; cp "$b" "$WORK/$name-B.jpg"; cp "$target" "$WORK/$name-target.jpg"
  echo "$name A=$ka B=$kb" >> "$KEY"
  imgs+=(-i "$WORK/$name-A.jpg" -i "$WORK/$name-B.jpg" -i "$WORK/$name-target.jpg")
  list="$list $name"
done
cat > "$WORK/prompt.txt" <<EOF
You are an art director. For each frame NAME in:$list
there are three images in this folder: NAME-A.jpg and NAME-B.jpg are two captures of a game from the same fixed camera, and NAME-target.jpg is a painted target of the same view. Open all three and look carefully.

For each frame write:
## NAME
Better: which of A or B is closer to the target, and what makes it so, in one line (or "no visible difference"). Judge form, material, density and dressing only, never light numbers, colour grade, fog or camera.
Gap: the single biggest thing still to build to close the difference to the target, with where it is (x/y %) and its share of the frame.

Be strict and honest; do not reward change for its own sake. For a change that is not visible from this camera, say "no visible difference". Give no marks or numbers out of ten.
EOF
"$ROOM/tools/look/codex.sh" --skip-git-repo-check -s read-only -C "$WORK" -m "${SCORE_MODEL:-gpt-6.2-astra}" -o "$OUT/raw.txt" "${imgs[@]}" - < "$WORK/prompt.txt" > "$OUT/score.log" 2>&1 || true
# Put the real names back: A/B -> before/now.
python3 - "$OUT/raw.txt" "$KEY" "$OUT/score.md" <<'PY'
import re, sys
raw = open(sys.argv[1]).read() if __import__('os').path.exists(sys.argv[1]) else ''
key = {}
for line in open(sys.argv[2]):
    n, a, b = line.split()
    key[n] = (a.split('=')[1], b.split('=')[1])
out, cur = [], None
for line in raw.splitlines():
    m = re.match(r'##\s+(\S+)', line)
    if m: cur = m.group(1)
    if cur in key:
        ka, kb = key[cur]
        line = re.sub(r'\bA\b', ka.upper(), line)
        line = re.sub(r'\bB\b', kb.upper(), line)
    out.append(line)
open(sys.argv[3], 'w').write('\n'.join(out) + '\n')
PY
rm -rf "$WORK"
echo "compared: $OUT/score.md"
