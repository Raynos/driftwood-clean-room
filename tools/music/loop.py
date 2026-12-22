#!/usr/bin/env python3
"""Cut each generated track into a seamless loop and ship it: public/music/<track>.m4a and score.json.

  ~/ml/speech/drama-3/.venv/bin/python tools/music/loop.py [--only sail,combat] [--report]

A loop is a stretch whose end sounds like its beginning: for every start and length, four seconds from the start are
compared with four seconds from the end (chroma and onsets), then lined up to the sample, and the last 1.2 s are
crossfaded into what came just before the start. The shipped file has half a second more of the loop on either side,
so a decoder's padding cannot be heard. Of two takes the better loop wins, less anything broken: holes, clipping,
a level that wanders. A take can be forced in takes.json: {"sail": "minimax3-22"}.
"""
import argparse, json, subprocess, tempfile
from pathlib import Path
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[2]
OLD = Path.home() / "ml/music/out-driftwood"
SRC, SHIP = OLD / "long", ROOT / "public/music"
FORCED = Path(__file__).with_name("takes.json")
HOP, WIN, PAD, FADE, LEVEL = 1024, 4096, 0.5, 1.2, 0.125
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--only", default=""); ap.add_argument("--report", action="store_true")
a = ap.parse_args()

def features(m, sr):
    n = (len(m) - WIN) // HOP
    fr = np.lib.stride_tricks.sliding_window_view(m, WIN)[::HOP][:n] * np.hanning(WIN)
    S = np.abs(np.fft.rfft(fr, axis=1)); f = np.fft.rfftfreq(WIN, 1 / sr)
    ok = (f > 60) & (f < 5000); pc = np.round(12 * np.log2(f[ok] / 440)).astype(int) % 12
    C = np.stack([S[:, ok][:, pc == i].sum(1) for i in range(12)], 1)
    C = C / (np.linalg.norm(C, axis=1, keepdims=True) + 1e-9)
    L = np.log1p(20 * S); on = np.maximum(0, np.diff(L, axis=0, prepend=L[:1])).sum(1); on = (on - on.mean()) / (on.std() + 1e-9)
    return C, on

def best_loop(x, sr):
    # (a tune that never quite comes back is asked again, less strictly, and with more of it to choose from)
    for least, late in ((0.8, 0.3), (0.72, 0.45), (0.64, 0.45)):
        lp = loop_at(x, sr, least, late)
        if lp: return lp
    return None

def loop_at(x, sr, least, late):
    m = x.mean(1); C, on = features(m, sr); fps = sr / HOP; W = int(4 * fps); n = len(C); dur = len(m) / sr
    # the last seconds of a generated track are often its ending: never loop from inside them
    best = (-9, 0, 0)
    for s in range(int((FADE + 0.2) * fps), int(min(14 if late < 0.4 else 30, dur * late) * fps), 3):
        for L in range(int((max(28, dur * 0.45) if late < 0.4 else 28) * fps), n - W - s - int(2 * fps)):
            c = float((C[s:s + W] * C[s + L:s + L + W]).sum(1).mean())
            if c < least: continue
            o = float((on[s:s + W] * on[s + L:s + L + W]).mean())
            q = c + 0.35 * o + 0.12 * (L / fps) / dur
            if q > best[0]: best = (q, s, L)
    q, s, L = best
    if L == 0: return None
    s, L = s * HOP, L * HOP
    # line the two up to the sample: the shift where they agree most
    k, w = int(0.05 * sr), int(1.5 * sr); ref = m[s:s + w]
    sh = max(range(-k, k + 1, 4), key=lambda d: float(ref @ m[s + L + d:s + L + d + w]))
    return q, s, L + sh

def broken(x, sr):
    m = np.abs(x).max(1); b = int(sr * 0.25); r = np.sqrt((x[:len(x) // b * b].reshape(-1, b, x.shape[1]) ** 2).mean((1, 2)))
    body = r[8:-12] if len(r) > 40 else r; mid = np.median(body) + 1e-9
    return 0.5 * float((body < mid * 0.08).mean()) * 10 + 3 * float((m > 0.999).mean()) * 100 + 0.1 * float(np.std(20 * np.log10(body + 1e-6)) / 6)

forced = json.loads(FORCED.read_text()) if FORCED.exists() else {}
info_p = SHIP / "score.json"; info = json.loads(info_p.read_text()) if info_p.exists() else {}
only = set(filter(None, a.only.split(",")))
tracks = {d.name.removeprefix("score-"): sorted(d.glob("*.wav")) for d in sorted(SRC.glob("score-*"))}
tracks["theme"] = sorted(OLD.glob("theme-tidecaller/*.wav"))
for name, files in tracks.items():
    if (only and name not in only) or not files: continue
    got = []
    for f in files:
        if name in forced and f.stem != forced[name]: continue
        x, sr = sf.read(f, always_2d=True); lp = best_loop(x, sr); bad = broken(x, sr)
        if lp is None: print(f"{name:14} {f.stem:12} no loop found"); continue
        q, s, L = lp; got.append((q - bad, f, x, sr, s, L)); print(f"{name:14} {f.stem:12} loop {q:.2f} broken {bad:.2f}  {s / sr:5.1f}s + {L / sr:5.1f}s of {len(x) / sr:.0f}s")
    if not got: continue
    q, f, x, sr, s, L = max(got, key=lambda g: g[0])
    print(f"{name:14} -> {f.stem}")
    if a.report: continue
    n = int(FADE * sr); y = x[s:s + L].copy(); k = np.linspace(0, np.pi / 2, n)[:, None]
    y[-n:] = y[-n:] * np.cos(k) + x[s - n:s] * np.sin(k)
    p = int(PAD * sr); y = np.concatenate([y[-p:], y, y[:p]])
    rms = float(np.sqrt((y ** 2).mean())); g = min(LEVEL / rms, 0.98 / float(np.abs(y).max()))
    SHIP.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as t:
        sf.write(f"{t}/a.wav", y * g, sr)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{t}/a.wav", "-c:a", "aac", "-b:a", "112k", "-movflags", "+faststart", str(SHIP / f"{name}.m4a")], check=True)
    info[name] = {"at": PAD, "len": round(L / sr, 5), "gain": round(LEVEL / (rms * g), 2)}
if not a.report: SHIP.mkdir(parents=True, exist_ok=True); info_p.write_text(json.dumps(info, indent=1, sort_keys=True) + "\n")
