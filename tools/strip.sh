#!/usr/bin/env bash
# tools/strip.sh out.png shot1.png shot2.png ...  -> one side-by-side strip of phone screenshots (each scaled to 390 wide)
set -euo pipefail
out="$1"; shift
python3 - "$out" "$@" <<'EOF'
import sys
from PIL import Image
out, files = sys.argv[1], sys.argv[2:]
ims = [Image.open(f).convert('RGB') for f in files]
ims = [im.resize((390, round(im.height * 390 / im.width))) for im in ims]
h = max(im.height for im in ims)
s = Image.new('RGB', (390 * len(ims), h))
for i, im in enumerate(ims): s.paste(im, (390 * i, 0))
s.save(out)
print(out, s.size)
EOF
