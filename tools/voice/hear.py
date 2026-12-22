#!/usr/bin/env python3
"""What a listener would write down: transcribe clips in English and score them against their words.

  python3 tools/voice/hear.py <clips dir> <jobs.json> [--json out.json]

A clip is <id>__t<N>.wav and a job is {"id", "text"}; [cues] in the text are not spoken. The score is the share
of words that came out wrong, missing or extra (0 is perfect). It cannot say whether a take is well acted.
"""
import argparse, json, re, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

MODEL = Path.home() / ".cache/whisper/ggml-medium.bin"
ap = argparse.ArgumentParser()
ap.add_argument("dir", type=Path); ap.add_argument("jobs", type=Path); ap.add_argument("--json", type=Path)
a = ap.parse_args()
say = {j["id"]: re.sub(r"\[[^\]]*\]", "", j["text"]) for j in json.loads(a.jobs.read_text())}
SAME = {"harbour": "harbor", "ok": "okay", "alright": "all right"}


def words(t):
    t = re.sub(r"\([^)]*\)|\*[^*]*\*|\[[^\]]*\]", " ", t.lower().replace("\u2019", "'"))
    return " ".join(SAME.get(w, w) for w in re.findall(r"[a-z0-9']+", t)).replace("'", "").split()


def wrong(want, got):
    prev = list(range(len(got) + 1))
    for i, x in enumerate(want, 1):
        cur = [i]
        for j, y in enumerate(got, 1):
            cur.append(min(prev[j] + 1, cur[-1] + 1, prev[j - 1] + (x != y)))
        prev = cur
    return prev[-1] / max(1, len(want))


def hear(wav):
    with tempfile.TemporaryDirectory() as d:
        w = Path(d) / "a.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-ar", "16000", "-ac", "1", w], check=True)
        r = subprocess.run(["whisper-cli", "-m", MODEL, "-l", "en", "-nt", "-np", "-t", "4", "-f", w], capture_output=True, text=True)
    return " ".join(r.stdout.split())


clips = [w for w in sorted(a.dir.glob("*__t*.wav")) if w.stem.rsplit("__t", 1)[0] in say]
with ThreadPoolExecutor(2) as ex:
    heard = list(ex.map(hear, clips))
rows = []
for w, h in zip(clips, heard):
    k = w.stem.rsplit("__t", 1)[0]
    rows.append({"clip": w.name, "id": k, "wrong": round(wrong(words(say[k]), words(h)), 3), "heard": h})
    print(f"{rows[-1]['wrong']:.2f}  {w.name:32} {h}")
if a.json:
    a.json.write_text(json.dumps(rows, indent=1))
