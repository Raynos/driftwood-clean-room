#!/bin/bash
# usage: tools/sheet.sh out.png cols "js1" "js2" ...   (each js is evaluated, then a shot is taken)
# Contact sheet of small looks, for judging poses/models cheaply.
export AGENT_BROWSER_SESSION=driftwood-lead
out=$1; cols=$2; shift 2
i=0
for js in "$@"; do
  agent-browser eval "$js; 1" >/dev/null 2>&1
  agent-browser wait ${SHEET_WAIT:-450} >/dev/null 2>&1
  agent-browser screenshot "shots/_sheet/$(printf %02d $i).png" >/dev/null 2>&1
  i=$((i+1))
done
python3 - "$out" "$cols" "$i" <<'PY'
import sys
from PIL import Image
out, cols, n = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
ims = [Image.open('shots/_sheet/%02d.png' % i).convert('RGB') for i in range(n)]
w, h = ims[0].size
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (w * cols, h * rows))
for i, im in enumerate(ims): sheet.paste(im, ((i % cols) * w, (i // cols) * h))
m = 1560 / max(sheet.size)
if m < 1: sheet = sheet.resize((int(sheet.size[0] * m), int(sheet.size[1] * m)), Image.LANCZOS)
sheet.save(out)
print(out, sheet.size)
PY
