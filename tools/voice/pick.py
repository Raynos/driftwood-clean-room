#!/usr/bin/env python3
"""Choose a take for every recorded line and ship it: public/voice/<id>.m4a and voices.json (id: seconds).

  ~/ml/speech/drama-3/.venv/bin/python tools/voice/pick.py [--only id,id] [--report]

Each take is heard by Whisper and measured. Lower is better:
  words wrong (most of it), a pitch far from the character's own voice, ringing, a long hole, clipping,
  and a pace no person would speak at.
Lines whose best take is still poor are listed at the end: record them again with record.py --seed 3 --only ...
A take can be forced by hand in takes.json: {"mq01.talk.1": 2}.
"""
import argparse, difflib, json, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = Path.home() / "ml/speech/out/driftwood/lines"
SHIP = ROOT / "public/voice"
CACHE = OUT / "heard.json"
POOR = 0.35
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--only", default="")
ap.add_argument("--report", action="store_true", help="choose and list, ship nothing")
a = ap.parse_args()
only = set(filter(None, a.only.split(",")))

lines = json.loads(subprocess.run(["npx", "tsx", "tools/story/compile.ts", "--cues"], cwd=ROOT, check=True, capture_output=True, text=True).stdout)
by = {l["id"]: l for l in lines}


def text(l):
    return (f"[{l['cue']}] " if l.get("cue") else "") + l["say"]


# the newest recording of each file, and only if it is of today's words
rec = {r["file"]: r for r in map(json.loads, (OUT / "results.jsonl").read_text().splitlines())}
takes = {}
for f, r in rec.items():
    k = f.rsplit("__t", 1)[0]
    if k in by and r["text"] == text(by[k]) and (OUT / f).exists() and (not only or k in only):
        takes.setdefault(k, []).append(f)

NUM = {"100": "hundred", "112": "hundred and twelve", "113": "hundred and thirteen", "1": "one", "2": "two", "3": "three", "4": "four",
       "5": "five", "9": "nine", "40": "forty", "50": "fifty", "60": "sixty"}


def words(t):
    t = re.sub(r"\([^)]*\)|\*[^*]*\*|\[[^\]]*\]", " ", t.lower().replace("\u2019", "'").replace("-", " "))
    t = " ".join(NUM.get(w, w) for w in re.findall(r"[a-z0-9']+", t.replace("harbour", "harbor")))
    return t.replace("'", "").split()


def wrong(want, got):
    prev = list(range(len(got) + 1))
    for i, x in enumerate(want, 1):
        cur = [i]
        for j, y in enumerate(got, 1):
            cur.append(min(prev[j] + 1, cur[-1] + 1, prev[j - 1] + (x != y)))
        prev = cur
    by_word = prev[-1] / max(1, len(want))
    # the same sounds spelled another way ("alright", "Ember Peak") are not wrong words
    x, y = "".join(want), "".join(got)
    alike = difflib.SequenceMatcher(None, x, y, autojunk=False).ratio()
    return 0.0 if alike > 0.94 else by_word


def hear(f):
    tmp = OUT / f".{f}.16k.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", OUT / f, "-ar", "16000", "-ac", "1", tmp], check=True)
    r = subprocess.run(["whisper-cli", "-m", Path.home() / ".cache/whisper/ggml-medium.bin", "-l", "en", "-nt", "-np", "-t", "4", "-f", tmp],
                       capture_output=True, text=True)
    tmp.unlink(missing_ok=True)
    return " ".join(r.stdout.split())


def measure(path):
    x, sr = sf.read(path)
    if x.ndim > 1:
        x = x.mean(1)
    n, hop = int(sr * 0.04), int(sr * 0.02)
    if len(x) < n * 3:
        return None
    fr = np.lib.stride_tricks.sliding_window_view(x, n)[::hop] * np.hanning(n)
    rms = np.sqrt((fr ** 2).mean(1)) + 1e-9
    on = np.flatnonzero(rms > rms.max() * 0.04)
    voiced = rms > rms.max() * 0.1
    spec = np.abs(np.fft.rfft(fr, 2 * n)) ** 2
    ac = np.fft.irfft(spec)[:, :n]
    lo, hi = int(sr / 600), int(sr / 70)
    peak = ac[:, lo:hi].argmax(1) + lo
    keep = voiced & (ac[np.arange(len(ac)), peak] > 0.4 * ac[:, 0])
    hole = best = 0
    for v in rms[on[0]:on[-1]] > rms.max() * 0.02:
        hole = 0 if v else hole + 1
        best = max(best, hole)
    fq = np.fft.rfftfreq(2 * n, 1 / sr)

    def band(p, q):
        return np.median(10 * np.log10(spec[voiced][:, (fq >= p) & (fq < q)].mean(1) + 1e-15))

    return {"f0": float(np.median(sr / peak[keep])) if keep.any() else 0.0, "hole": best * 0.02,
            "ring": float(band(7750, 8700) - band(6700, 7350)), "clip": float((np.abs(x) > 0.995).mean()),
            "from": max(0.0, on[0] * 0.02 - 0.05), "to": min(len(x) / sr, on[-1] * 0.02 + 0.16)}


def stamp(f):
    return f"{f}@{int((OUT / f).stat().st_mtime)}"


cache = json.loads(CACHE.read_text()) if CACHE.exists() else {}
todo = [f for fs in takes.values() for f in fs if stamp(f) not in cache]
with ThreadPoolExecutor(2) as ex:
    for f, h in zip(todo, ex.map(hear, todo)):
        cache[stamp(f)] = h
CACHE.write_text(json.dumps(cache, indent=0))

home = {p.stem: measure(p)["f0"] for p in (OUT / "refs").glob("*.wav")}
forced = json.loads((HERE / "takes.json").read_text()) if (HERE / "takes.json").exists() else {}
chosen, poor = {}, []
for k, fs in takes.items():
    l, scored = by[k], []
    want = words(l["say"])
    loud = re.search(r"shout|yell|roar|bellow|scream|whoop|bawl|shriek|desperat|breathless|fighting|running|sprinting|furious|gasping|urgent|alarmed|indignant|thrill", l.get("cue", ""))
    for f in sorted(fs):
        m = measure(OUT / f)
        if not m:
            continue
        w, secs = wrong(want, words(cache[stamp(f)])), m["to"] - m["from"]
        off = abs(np.log2(m["f0"] / home[l["who"]])) if m["f0"] and home.get(l["who"]) else 0.5
        pace = len(want) / max(0.3, secs)
        s = w * (0.4 if len(want) < 4 else 1)
        s += max(0, off - (0.7 if loud else 0.4)) * 0.6
        s += 0.5 if m["ring"] > 15 else 0
        s += max(0, m["hole"] - 1.4) * 0.3 + min(0.4, m["clip"] * 40)
        s += 0.4 if pace > 6.5 or (pace < 0.8 and len(want) > 3) else 0
        scored.append((float(s), f, m, round(w, 2)))
    if not scored:
        continue
    hand = [x for x in scored if k in forced and x[1].endswith(f"__t{forced[k]}.wav")]
    pick = hand[0] if hand else min(scored, key=lambda x: x[0])
    chosen[k] = pick
    if pick[0] > POOR and not hand:
        poor.append((round(pick[0], 2), k, l["say"], cache[stamp(pick[1])]))

print(f"{len(chosen)} of {len(lines)} lines have a take; {len(poor)} are poor")
for s, k, say, got in sorted(poor, reverse=True):
    print(f"  {s:.2f} {k}\n       want:  {say}\n       heard: {got}")
if poor:
    print("again: python3 tools/voice/record.py --seed 3 --only " + ",".join(p[1] for p in poor))
if a.report:
    sys.exit()

SHIP.mkdir(parents=True, exist_ok=True)
book, srcs_f = SHIP / "voices.json", OUT / "shipped.json"
lengths = json.loads(book.read_text()) if book.exists() else {}
srcs = json.loads(srcs_f.read_text()) if srcs_f.exists() else {}


def ship(item):
    k, (_, f, m, _) = item
    dst, secs = SHIP / f"{k}.m4a", m["to"] - m["from"]
    if srcs.get(k) != stamp(f) or not dst.exists():
        # whispers stay a little under the rest, shouts a little over
        cue = by[k].get("cue", "")
        lufs = -19 if re.search(r"whisper|barely|faint|hushed", cue) else -15 if re.search(r"shout|yell|roar|bellow|scream", cue) else -17
        chain = f"highpass=f=60,loudnorm=I={lufs}:TP=-1.5:LRA=11,afade=t=in:d=0.02,areverse,afade=t=in:d=0.06,areverse"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{m['from']:.3f}", "-t", f"{secs:.3f}", "-i", OUT / f, "-af", chain,
                        "-ar", "44100", "-ac", "1", "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", dst], check=True)
        srcs[k] = stamp(f)
    return k, round(secs, 2)


with ThreadPoolExecutor(6) as ex:
    for k, secs in ex.map(ship, chosen.items()):
        lengths[k] = secs
for k in [k for k in lengths if k not in by]:
    del lengths[k]
    (SHIP / f"{k}.m4a").unlink(missing_ok=True)
book.write_text(json.dumps(dict(sorted(lengths.items())), indent=0) + "\n")
srcs_f.write_text(json.dumps(srcs, indent=0))
size = sum(p.stat().st_size for p in SHIP.glob("*.m4a")) / 1e6
print(f"shipped {len(lengths)} lines, {sum(lengths.values()) / 60:.1f} minutes, {size:.1f} MB")
