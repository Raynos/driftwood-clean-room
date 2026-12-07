#!/usr/bin/env bash
# round.sh <outdir> [frame.jpg ...]   one blind critic round (bible §11.5).
#
# The frames (default: every desktop golden frame, docs/media/golden/*-d.jpg; pass a fresh
# capture, or a before set and a now set together for a before-and-after round) are shuffled,
# numbered and laid six to a sheet with no names. The key (tile number -> file) goes to
# <outdir>/key.txt, which the critic never sees: it runs in a fresh temp folder holding only the
# sheets and its brief (copied to <outdir>/sheets when the round ends).
# The critic is a fresh codex process every round (tools/look/codex.sh, read-only, every browser
# plugin off), given the sheets and prompt.txt with the declared look (docs/LOOK.md) and the ten
# laws (docs/HOW-TO-GRAPHICS-BIBLE.md) filled in: never the plan, scores, fix list or history.
# Its answer: <outdir>/critic.txt. NO_CRITIC=1 stops after the sheets. SEED=<n> fixes the order.
# Pass rule (§11.5): two rounds running with no severity 3 and at most two severity 2.
set -euo pipefail
ROOM="$(cd "$(dirname "$0")/../../.." && pwd)"
[ $# -ge 1 ] || { sed -n '2,13p' "$0"; exit 1; }
OUT="$(mkdir -p "$1" && cd "$1" && pwd)"; shift
if [ $# -eq 0 ]; then set -- "$ROOM"/docs/media/golden/*-d.jpg; fi
FONT="/System/Library/Fonts/Supplemental/Arial Bold.ttf"
TMP="$(mktemp -d)"; SHEETS="$(mktemp -d)"
finish() { rm -rf "$OUT/sheets"; cp -R "$SHEETS" "$OUT/sheets"; rm -rf "$TMP" "$SHEETS"; }
trap finish EXIT

# shuffle (python, so SEED can fix it), number, write the key
python3 - "$OUT/key.txt" "${SEED:-}" "$@" > "$TMP/order" <<'PY'
import random, sys
key, seed, files = sys.argv[1], sys.argv[2], sys.argv[3:]
rnd = random.Random(int(seed)) if seed else random.SystemRandom()
rnd.shuffle(files)
with open(key, 'w') as k:
    for i, f in enumerate(files, 1):
        k.write(f'{i}\t{f}\n')
        print(f)
PY
i=0
while IFS= read -r f; do
  i=$((i + 1))
  magick "$f" -resize '720x720>' -font "$FONT" -pointsize 40 -fill white -stroke black -strokewidth 2 -gravity northwest -annotate +14+8 "$i" "$TMP/tile-$(printf %02d $i).png"
done < "$TMP/order"
n=$i; s=0; args=()
for t in $(ls "$TMP"/tile-*.png | sort); do
  args+=("$t")
  if [ ${#args[@]} -eq 6 ]; then s=$((s + 1)); magick montage "${args[@]}" -tile 3x2 -geometry +4+4 -background '#222' -quality 88 "$SHEETS/sheet-$s.jpg"; args=(); fi
done
if [ ${#args[@]} -gt 0 ]; then s=$((s + 1)); magick montage "${args[@]}" -tile 3x2 -geometry +4+4 -background '#222' -quality 88 "$SHEETS/sheet-$s.jpg"; fi
echo "$n tiles on $s sheets in $OUT/sheets; key in $OUT/key.txt"

# the brief: prompt.txt with the declared look and the ten laws filled in
python3 - "$ROOM" > "$SHEETS/prompt.txt" <<'PY'
import re, sys, pathlib
room = pathlib.Path(sys.argv[1])
look = (room / 'docs/LOOK.md').read_text()
m = re.search(r'^## The V2 look, declared.*?\n(.*?)^## ', look, re.S | re.M)
look = '\n'.join(l for l in re.sub(r'^>\s?', '', m.group(1), flags=re.M).replace('**', '').replace('`', '').strip().splitlines() if 'word for word' not in l)
bible = (room / 'docs/HOW-TO-GRAPHICS-BIBLE.md').read_text()
m = re.search(r'^## The ten laws\n(.*?)^## ', bible, re.S | re.M)
laws = m.group(1).replace('**', '').replace('`', '').strip()
# section numbers point into a document the critic never gets
laws = re.sub(r'\s*\(§[^)]*\)', '', laws)
laws = re.sub(r'\s*§[\d.]+[a-z]?', '', laws)
p = (room / 'tools/look/critic/prompt.txt').read_text()
print(p.replace('{{LOOK}}', look).replace('{{LAWS}}', laws), end='')
PY
if [ -n "${NO_CRITIC:-}" ]; then echo "sheets only (NO_CRITIC)"; exit 0; fi

imgs=(); for f in "$SHEETS"/sheet-*.jpg; do imgs+=(-i "$f"); done
"$ROOM/tools/look/codex.sh" --skip-git-repo-check -s read-only -C "$SHEETS" -m "${CRITIC_MODEL:-gpt-6.2-astra}" "${imgs[@]}" - < "$SHEETS/prompt.txt" > "$OUT/critic.log" 2>&1 || true
# the answer is the log's last message (codex prints its final reply after a 'codex' line)
python3 - "$OUT/critic.log" > "$OUT/critic.txt" <<'PY'
import sys
t = open(sys.argv[1], errors='replace').read()
i = t.rfind('\ncodex\n')
print(t[i + 7:].strip() if i >= 0 else t.strip())
PY
echo "critic: $OUT/critic.txt"
