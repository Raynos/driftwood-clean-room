#!/usr/bin/env python3
"""Record the script: every line that has no takes yet, or whose words, cue or voice have changed.

  python3 tools/voice/record.py [--takes 2] [--seed 1] [--only id,id] [--dry]

Reads the script (tools/story/compile.ts --cues) and the cast (cast.json, cast/<who>.flac: a few seconds of each
voice, which Drama 3 copies). Takes go to ~/ml/speech/out/driftwood/lines; pick.py chooses and ships them.
"""
import argparse, json, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = Path.home() / "ml/speech/out/driftwood/lines"
JOBS = Path.home() / "ml/speech/jobs/driftwood-lines.json"
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--takes", type=int, default=2)
ap.add_argument("--seed", type=int, default=1)
ap.add_argument("--only", default="")
ap.add_argument("--dry", action="store_true")
a = ap.parse_args()

cast = json.loads((HERE / "cast.json").read_text())
lines = json.loads(subprocess.run(["npx", "tsx", "tools/story/compile.ts", "--cues"], cwd=ROOT, check=True, capture_output=True, text=True).stdout)
refs = OUT / "refs"
refs.mkdir(parents=True, exist_ok=True)
for who in cast:
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", HERE / f"cast/{who}.flac", refs / f"{who}.wav"], check=True)
log = OUT / "results.jsonl"
last = {}
if log.exists():
    for r in map(json.loads, log.read_text().splitlines()):
        last[r["file"]] = (r["text"], r["ref"])
only = set(filter(None, a.only.split(",")))
jobs = []
for l in lines:
    if only and l["id"] not in only:
        continue
    if l["who"] not in cast:
        sys.exit(f"{l['id']}: nobody is cast as {l['who']}")
    text = (f"[{l['cue']}] " if l.get("cue") else "") + l["say"]
    ref = str(refs / f"{l['who']}.wav")
    want = [f"{l['id']}__t{s}.wav" for s in range(a.seed, a.seed + a.takes)]
    if all(last.get(w) == (text, ref) and (OUT / w).exists() for w in want):
        continue
    jobs.append({"id": l["id"], "text": text, "ref": ref, "ref_text": cast[l["who"]]["says"]})
# one voice after another, so a run that is cut short leaves whole characters done
jobs.sort(key=lambda j: j["ref"])
JOBS.write_text(json.dumps(jobs, indent=1, ensure_ascii=False))
print(f"{len(jobs)} of {len(lines)} lines to record, {a.takes} takes each")
if jobs and not a.dry:
    sys.exit(subprocess.run([Path.home() / "projects/localai/bin/speech/run.sh", "--jobs", JOBS, "--out", OUT, "--takes", str(a.takes), "--seed", str(a.seed)]).returncode)
