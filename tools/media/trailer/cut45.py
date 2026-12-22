#!/usr/bin/env python3
"""Cuts the 45 s trailer (docs/media/trailer/TRAILER-45.md) from the x-* shots (shots45.js), at 60 fps.

  cut45.py picture <frames dir> <work dir> <font.ttf>         the picture: <work>/f/<frame>.jpg
  cut45.py sound <music.wav> <voice dir> <sfx dir> <work dir>  the mix: <work>/mix.wav
  cut45.py join <work dir> <out.mp4>                          both, encoded, with the poster beside it

Every cut is on the music's grid (BEAT; the take is measured, not asked for a tempo), counted in beats from the first
frame. The first frame is the cover: no fade in. The spoken lines are burned in, for a feed that plays without sound.
Needs numpy, scipy, soundfile, Pillow, pyloudnorm and ffmpeg."""
import sys, os, subprocess, json
from concurrent.futures import ProcessPoolExecutor

FPS, BEAT = 60, 60 / 150.54
TOTAL = 112  # beats: 28 bars, 44.64 s
BAR0 = 0.266  # where the take's first bar starts
fr = lambda b: round(b * BEAT * FPS)

# (beat it starts on, shot, first frame, {speed, zoom: a steady crop, punch: a crop that settles in 9 frames, x/y: the crop's centre})
CUT = [
    # the storm
    (0, 'x-storm', 14, {}), (4, 'x-storm', 150, {'zoom': 1.12, 'x': .42, 'y': .4}), (8.5, 'x-storm', 476, {'punch': .05}),
    # the bright world
    (12, 'x-crane', 0, {'speed': 1.3}), (20, 'x-helm', 0, {}), (25.5, 'x-drain', 5, {}), (34, 'x-ride', 20, {}),
    # the drop
    (36, 'x-leap2', 46, {'speed': .48, 'punch': .04, 'zoom': 1.2, 'x': .5, 'y': .52}), (41, 'x-talk', 24, {'zoom': 1.3, 'x': .47, 'y': .64}), (44, 'x-boat', 20, {}), (48, 'x-fire', 12, {'punch': .1, 'zoom': 1.3, 'to': 1.45, 'x': .5, 'y': .62}),
    (49.5, 'x-guns', 28, {'punch': .06}), (51, 'x-volley', 86, {}), (53, 'x-anchor', 12, {'to': 1.12, 'x': .6, 'y': .55}),
    # the hush under the sea
    (56, 'x-plunge', 131, {'speed': 1.2}), (58.5, 'x-sky', 98, {}),
    # the build
    (64, 'x-whirl', 12, {}), (66.5, 'x-cinder', 7, {'speed': .8}), (70, 'x-mael2', 0, {}),
    # near silence
    (76, 'x-marin', 0, {}), (79, 'x-face', 0, {}),
    # everybody in his way
    (84, 'x-rush', 28, {'punch': .05, 'zoom': 1.15, 'x': .5, 'y': .58}), (86.5, 'x-mfight2', 28, {'punch': .04, 'zoom': 1.4, 'x': .4, 'y': .58}), (88.5, 'x-bolt', 18, {'zoom': 1.12, 'x': .5, 'y': .5}),
    # the last one
    (93, 'x-charge', 72, {}), (96, 'x-blow3', 0, {'punch': .05}), (98.5, 'x-blow3', 60, {'speed': .7, 'to': 1.12, 'x': .55, 'y': .5}),
    (100, 'card-isle', 0, {}),
]
# white, on a hit: (beat, strength, frames)
FLASH = [(12, .95, 9), (36, .5, 5), (49.5, .35, 4), (96.9, .4, 5), (100, .9, 10)]

# (start s, line, from s, to s, gain dB, [(who speaks, if not Kit | words, shown from, to)]); the words are on the screen while they are said
SAY = [
    (0.0, 'mq01.scene.1', 0, None, 2, [("Is that all you've got?!", 0, 1.48)]),
    (1.52, 'mq01.scene.2', 0, None, 0, [("…Please let that be all you've got.", 1.56, 3.4)]),
    (3.44, 'mq01.scene.3', 0, None, 1, [('Hold on, hold on, hold on!', 3.47, 4.77)]),
    (5.25, 'mq01.turnin.4', 0, None, 0, [('NANA|What are you doing out here, child?', 5.26, 7.42)]),
    (7.62, 'mq01.turnin.5', 0, None, 0, [('Looking for somebody.', 7.63, 8.75), ("She's a year late for supper.", 8.86, 10.28)]),
    (10.5, 'mq04.scene.1', 0, None, 0, [('The whole sea just… left.', 10.54, 13.55)]),
    (14.38, 'mq06.scene.2', 0, None, 2, [('WOOOAAAH!', 14.44, 15.94)]),
    (16.22, 'mq09.scene.1', 4.02, 7.29, 2, [("CAPTAIN SCUTTLE|They've sent a boy in a BATHTUB!", 16.52, 19.08)]),
    (19.29, 'mq09.scene.1', 7.29, None, 4, [('FIRE!', 19.29, 20.1)]),
    (22.36, 'mq07.scene.2', 1.53, None, 0, [("There's a sky down here,", 22.37, 24.1), ("and it's the sea.", 24.38, 25.5)]),
    (26.60, 'mq10.bark.ride.1', 1.04, None, 1, [('This is fine!', 26.70, 27.9), ('This is a normal amount of water!', 28.07, 30.25)]),
    (30.34, 'mq12.bark.dark.2', 5.88, None, 2, [('MARIN, HIS SISTER|Go home, Kit.', 30.36, 31.52)]),
    (31.56, 'mq12.bark.dark.3', 0, None, 2, [('You first.', 32.13, 33.3)]),
    (37.5, 'mq13.bark.minute.3', 3.04, None, 4, [('MARIN|Hit it, Kit!', 37.51, 38.6)]),
    (41.62, 'mq13.scene.1', 0, None, 1, [("MARIN|…You're late.", 41.68, 43.2)]),
]
# the take's bars, in the order they are used: one bar of storm alone, then these
BARS = [(0, 6), (10, 19), (20, 22), (23, 30), (38, 41)]


def dur(voice_dir, line):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{voice_dir}/{line}.m4a']))


def one(job):
    from PIL import Image, ImageDraw, ImageFont
    out, src, crop, flash, text, k, font = job
    im = Image.open(src).convert('RGB')
    W, H = im.size
    if (W, H) != (1920, 1080): im = im.resize((1920, 1080), Image.LANCZOS); W, H = 1920, 1080
    z, cx, cy = crop
    if z > 1.0005:
        w, h = W / z, H / z; x = min(max(cx * W - w / 2, 0), W - w); y = min(max(cy * H - h / 2, 0), H - h)
        im = im.resize((W, H), Image.LANCZOS, box=(x, y, x + w, y + h))
    if flash > 0: im = Image.blend(im, Image.new('RGB', (W, H), (255, 252, 244)), flash)
    if text:
        who, text = text.split('|') if '|' in text else ('', text)
        big = text.isupper() and len(text) < 12
        f = ImageFont.truetype(font, 96 if big else 66)
        lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
        a = int(255 * k); y = H * .675 if int(os.path.basename(out)[:5]) >= fr(CUT[-1][0]) else H - 124  # (on the card, between the name and the address)
        d.text((W / 2, y + 3), text, font=f, anchor='mm', fill=(8, 12, 36, int(a * .55)), stroke_width=9, stroke_fill=(8, 12, 36, int(a * .55)))
        d.text((W / 2, y), text, font=f, anchor='mm', fill=(255, 250, 236, a), stroke_width=5, stroke_fill=(14, 20, 54, a))
        if who: d.text((W / 2, y - 70), who, font=ImageFont.truetype(font, 50), anchor='mm', fill=(127, 240, 226, a), stroke_width=4, stroke_fill=(14, 20, 54, a))
        im = Image.alpha_composite(im.convert('RGBA'), lay).convert('RGB')
    im.save(out, quality=95, subsampling=0)
    return out


def picture(frames, work, font):
    os.makedirs(f'{work}/f', exist_ok=True)
    caps = [(a, b, w) for *_, words in SAY for w, a, b in words]
    jobs = []
    for i, (b, shot, first, o) in enumerate(CUT):
        s, e = fr(b), fr(CUT[i + 1][0] if i + 1 < len(CUT) else TOTAL)
        d = f'{frames}/{shot}-l'; files = sorted(os.listdir(d)); sp = o.get('speed', 1)
        if first + (e - s - 1) * sp > len(files) - 1: raise SystemExit(f'{shot}: wants frame {first + (e - s - 1) * sp:.0f}, has {len(files)}')
        for n in range(s, e):
            j = n - s; z = (o.get('zoom', 1) + (o.get('to', o.get('zoom', 1)) - o.get('zoom', 1)) * j / (e - s)) * (1 + o.get('punch', 0) * max(0, 1 - j / 9) ** 2)
            fl = max([st * (1 - (n - fr(fb)) / k) ** 1.6 for fb, st, k in FLASH if 0 <= n - fr(fb) < k] or [0])
            t = n / FPS; cap = next((c for c in caps if c[0] <= t < c[1]), None)
            k = min(1, (t - cap[0]) / .06, max(0, (cap[1] - t) / .08)) if cap else 0
            jobs.append((f'{work}/f/{n:05d}.jpg', f'{d}/{files[int(first + j * sp + 1e-6)]}', (z, o.get('x', .5), o.get('y', .5)), fl, cap[2] if cap and k > 0 else None, k, font))
    # (only the frames whose recipe or source changed are drawn again)
    memo = f'{work}/frames.json'; old = json.load(open(memo)) if os.path.exists(memo) else {}
    new = {j[0]: [str(j[1:]), os.path.getmtime(j[1])] for j in jobs}; todo = [j for j in jobs if old.get(j[0]) != new[j[0]] or not os.path.exists(j[0])]
    with ProcessPoolExecutor(8) as P: list(P.map(one, todo, chunksize=24))
    json.dump(new, open(memo, 'w')); n = len(jobs); print(len(todo), 'drawn,', end=' ')
    print(n, 'frames', n / FPS, 's')


# ---------------------------------------------------------------- sound
SR = 48000


def load(path):
    import numpy as np
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'])
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def sound(music, voices, sfx, work):
    import glob
    import numpy as np, soundfile as sf, pyloudnorm as pyln
    from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    rng = np.random.default_rng(45)
    N = int(fr(TOTAL) / FPS * SR); db = lambda x: 10 ** (x / 20); T = lambda b: b * BEAT
    meter = pyln.Meter(SR)
    filt = lambda x, f, kind, o=2: sosfilt(butter(o, f, kind, fs=SR, output='sos'), x, axis=0)
    st = lambda m: np.stack([m, m], 1)

    def put(bus, x, at, g=0, pan=0):
        i = int(round(at * SR))
        if i < 0: x = x[-i:]; i = 0
        n = min(len(x), len(bus) - i)
        if n > 0: bus[i:i + n] += x[:n] * db(g) * np.array([min(1, 1 - pan), min(1, 1 + pan)])
    fade = lambda x, a=.004, b=.03: x * np.minimum(1, np.minimum(np.arange(len(x)) / (a * SR), (len(x) - np.arange(len(x))) / (b * SR)))[:, None]

    # the music: whole bars of the take, joined on their downbeats
    m = load(music); M = np.zeros((N, 2)); at = 4 * BEAT; bar = 4 * BEAT; pre = .03
    for a, b in BARS:
        x = m[max(0, int((BAR0 + a * bar - pre) * SR)):int((BAR0 + b * bar) * SR)]
        put(M, fade(x, pre, .03), at - pre); at += (b - a) * bar
    M *= db(-15 - meter.integrated_loudness(M[int(4.7 * SR):int(40 * SR)]))
    g = np.ones(N); a, b, c = (int(q * SR) for q in (T(95.6), T(96.1), T(96.9) - .02)); g[a:b] = np.linspace(1, .4, b - a); g[b:c] = .4; M *= g[:, None]  # (the music holds its breath before the last blow)
    for q in (T(54.5), T(64) + 34 / FPS, T(84) + 12 / FPS, T(86.5) + 14 / FPS, T(88.5) + 17 / FPS):  # (and gets out of the way of every blow)
        i, k = int(q * SR), int(.09 * SR); M[i - k:i] *= np.linspace(1, .3, k)[:, None]; k2 = int(.16 * SR); M[i:i + k2] *= np.linspace(.3, 1, k2)[:, None]
    tail = int((TOTAL * BEAT - 1.0) * SR); M[tail:] *= np.linspace(1, 0, N - tail)[:, None] ** 1.5

    # the voices: each brought to one level, a touch of compression, close and dry
    V = np.zeros((N, 2)); key = np.zeros(N)
    for t0, line, a, b, g, _ in SAY:
        x = load(f'{voices}/{line}.m4a'); x = x[int(a * SR):int(b * SR) if b else None].mean(1)
        x = filt(x, 85, 'highpass'); x = x + .35 * filt(x, 3000, 'highpass')
        env = np.sqrt(np.maximum(0, uniform_filter1d(x ** 2, int(.02 * SR)))) + 1e-5; ref = np.percentile(env, 92); x = x * np.minimum(2.2, (ref / env) ** .35)
        x = st(x); x *= db(-15 - meter.integrated_loudness(np.pad(x, ((0, max(0, SR - len(x))), (0, 0)))))
        put(V, fade(x, .004, .03), t0, g); i = int(t0 * SR); key[i:i + len(x)] = 1
    duck = uniform_filter1d(maximum_filter1d(key, int(.1 * SR)), int(.12 * SR))

    # the effects
    F = np.zeros((N, 2))
    def fx(name, at, g=0, rate=1, pan=0, take=0, cut=None):
        f = sorted(glob.glob(f'{sfx}/{name}-*'))
        x = load(f[take % len(f)]); x = x / (np.abs(x).max() + 1e-9)
        if rate != 1: q = np.arange(0, len(x) - 1, rate); i = q.astype(int); u = (q - i)[:, None]; x = x[i] * (1 - u) + x[i + 1] * u
        if cut: x = x[:int(cut * SR)]
        put(F, fade(x, .002, .05), at, g, pan)
    def boom(at, g=0, f0=95, f1=34, secs=1.3):
        t = np.arange(int(secs * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t * 14); x = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t * 3.4)
        n = filt(rng.normal(size=len(t)), 900, 'lowpass') * np.exp(-t * 16) * 1.2; put(F, fade(st(np.tanh(1.6 * (x + n))), .001, .1), at, g)
    def crack(at, g=0):  # thunder close by: the tear, then the roll
        t = np.arange(int(2.4 * SR)) / SR; a = filt(rng.normal(size=(len(t), 2)), 1400, 'highpass') * (np.exp(-t * 11) * (1 + .8 * np.sign(np.sin(t * 190))))[:, None]
        r = filt(rng.normal(size=(len(t), 2)), 190, 'lowpass') * (np.exp(-t * 1.7) * (1 + .6 * np.sin(t * 9)))[:, None] * 7; x = a + r; put(F, fade(x / np.abs(x).max(), .001, .4), at, g)
    def whoosh(at, g=0, secs=.4, lo=300, hi=5000):
        n = int(secs * SR); t = np.arange(n) / n; x = rng.normal(size=(n, 2)); y = np.zeros_like(x); K = 14
        for i in range(K):
            f = lo * (hi / lo) ** (i / (K - 1)); band = sosfiltfilt(butter(1, [f * .8, f * 1.25], 'bandpass', fs=SR, output='sos'), x, axis=0); y += band * np.exp(-((t - (.15 + .7 * i / (K - 1))) / .16) ** 2)[:, None]
        put(F, fade(y / np.abs(y).max() * np.sin(np.pi * t)[:, None], .01, .05), at - secs * .7, g)
    def riser(end, secs, g=0):
        n = int(secs * SR); t = np.arange(n) / n; f = 180 * 7 ** t; x = np.sin(TAU * np.cumsum(f) / SR) * .25 + np.sin(TAU * np.cumsum(f * 1.503) / SR) * .15
        z = filt(rng.normal(size=(n, 2)), 1800, 'highpass') * .5; put(F, fade((st(x) + z) * (t ** 2.6)[:, None], .01, .012), end - secs, g)
    def bed(a, b, lo, hi, g, fi=.15, fo=.3):
        n = int((b - a) * SR); x = sosfilt(butter(1, [lo, hi], 'bandpass', fs=SR, output='sos'), rng.normal(size=(n, 2)), axis=0); put(F, fade(x / np.abs(x).max(), fi, fo), a, g)
    TAU = 2 * np.pi
    at = lambda shot_beat, frames=0: T(shot_beat) + frames / FPS
    # the storm
    bed(0, T(12) + .1, 700, 7000, -13, .005, .12); bed(0, T(12) + .1, 40, 260, -8, .005, .12)
    crack(0.0, -6); fx('splash', .35, -12); crack(T(4) + .05, -11); whoosh(T(8.5), -12); fx('splash', T(8.5) + .1, -9, .8); fx('splash', T(8.5) + .75, -8, .7, take=1)
    crack(at(8.5, 66), -2); boom(at(8.5, 66), -4); riser(T(12), .8, -14)
    # the world
    boom(T(12), -1); fx('splash', T(12), -7, .7); whoosh(T(12) + .12, -12); bed(T(12), T(32), 300, 2600, -27, .1, .3); whoosh(T(20), -20); whoosh(T(26), -18); bed(T(26), T(34), 200, 1500, -19, .5, .4)
    fx('dive', T(34), -6, .85); bed(T(34), T(36), 60, 420, -13, .05, .1); riser(T(36), 1.0, -13)
    boom(T(36), -3); fx('splash', T(36), -2, .72); fx('splash', T(36) + .05, -5, .9, take=1); whoosh(T(36) + .25, -9, .7); fx('splash', T(39.4), -9, .8)
    boom(T(41), -5, 90, 36, .9); whoosh(T(41), -12); fx('swordSwing', at(41, 68), -12); whoosh(T(44), -14); fx('splash', T(44), -12, .8); boom(T(48), -7, 90, 40, .6); whoosh(T(48), -11, .3)
    for k, f in enumerate((2, 26)): boom(at(49.5, f), -2, 130, 38, .9); fx('rifleFire', at(49.5, f), -6, .5, -.2, k)
    fx('splash', at(51, 27), -2, .7); fx('splash', at(51, 33), -5, .95, .2, 1); boom(at(51, 26), -7, 90, 40, .6)
    fx('swordSwing', T(53), -9); whoosh(at(53, 32), -10, .3); boom(T(54.5), -1, 120, 32, 1.4); fx('land-hard', T(54.5), -4, .7); fx('kill', T(54.5), -7); crack(T(54.5), -14)
    # under the sea
    fx('dive', T(56), -7, .8); bed(T(56), T(64), 50, 340, -14, .1, .6); fx('dive', T(57.2), -9, .6, 0, 1); riser(T(64), 1.0, -17)
    # the build
    boom(T(64), -7); fx('swordHeavy', at(64, 26), -7); fx('swordHit-wood', at(64, 34), -4); fx('kill', at(64, 34), -7); boom(at(64, 34), -5)
    boom(T(66.5), -3, 110, 30, 1.6); fx('bear_roar', T(66.5) + .12, -8, .62, 0, 0, 1.2); bed(T(70), T(76), 220, 2400, -10, .15, .15); boom(T(70), -3); fx('splash', T(70), -4, .7); whoosh(T(70), -8, .5); whoosh(at(70, 40), -10, .6); fx('splash', at(70, 50), -8, .65, 0, 1); riser(T(76), 1.5, -14)
    # near silence
    boom(T(76), -1, 80, 27, 2.6); bed(T(76) + .2, T(84), 35, 150, -15, .6, .3); riser(T(84), .9, -16)
    # everybody
    boom(T(84), -3); whoosh(T(84), -13); fx('swordHeavy', at(84, 4), -7); fx('swordHit-wood', at(84, 12), -3); fx('kill', at(84, 12), -6); boom(at(84, 12), -4)
    fx('swordSwing', at(86.5, 6), -7); fx('swordHit-wood', at(86.5, 14), -2, .95); boom(at(86.5, 14), -3)
    crack(at(88.5, 17), -1); boom(at(88.5, 17), -3); crack(at(88.5, 73), -5); boom(at(88.5, 73), -8); riser(T(93), .7, -15)
    # the last one
    boom(T(93), -2, 110, 30, 1.5); fx('bear_roar', T(93) + .1, -9, .5, 0, 0, 1.6); fx('footstep-rock', T(93) + .25, -14); fx('footstep-rock', T(93) + .55, -13, take=1); fx('footstep-rock', T(93) + .85, -12)
    
    fx('swordHeavy', T(96.1), -6); whoosh(T(96.9), -5, .4); fx('splash', T(96.9), -1, .62); fx('swordHit-flesh', T(96.9), -3, .7); boom(T(96.9), 1, 120, 28, 1.6); crack(T(96.9), -9); fx('bear_roar', T(96.9) + .1, -7, .45, 0, 0, 1.2); riser(T(100), .7, -12)
    boom(T(100), 1, 100, 26, 2.8); crack(T(100), -10); bed(T(100), T(112), 200, 1200, -27, .5, 1.2)
    whoosh(T(100) + .3, -18, .5)

    mix = M * db(-7.5 * duck)[:, None] + V * db(1.5) + F * db(-4.5 - 3.5 * duck)[:, None]
    # a gentle bus glue, then loudness, then a look-ahead limiter on the oversampled peak
    def limit(x, ceil):
        up = np.abs(resample_poly(x, 4, 1, axis=0)).max(1); pk = up[:len(x) * 4].reshape(-1, 4).max(1); g = np.minimum(1, ceil / (pk + 1e-9)); n = int(.004 * SR)
        g = -maximum_filter1d(-g, 2 * n + 1); rel = np.exp(-1 / (.09 * SR)); o = np.empty_like(g); s = 1.0
        for i, v in enumerate(g.tolist()): s = v if v < s else 1 - (1 - s) * rel if 1 - (1 - s) * rel < v else v; o[i] = s
        return x * uniform_filter1d(o, n)[:, None]
    for _ in range(4): mix *= db(-14 - meter.integrated_loudness(mix)); mix = limit(mix, db(-1.6))
    tp = 20 * np.log10(np.abs(resample_poly(mix, 4, 1, axis=0)).max()); print('LUFS %.1f  true peak %.1f' % (meter.integrated_loudness(mix), tp))
    v = meter.integrated_loudness(V * db(1.5)); print('voices %.1f' % v)
    for t0, line, a, b, g, w in SAY:
        i = int(t0 * SR); j = i + int(((b or dur(voices, line)) - a) * SR); r = lambda x: 20 * np.log10(np.sqrt(np.mean(x[i:j] ** 2)) + 1e-9)
        print('  %5.2f %-34s voice over the rest %+.1f dB' % (t0, w[0][0][:34], r(V * db(1.5)) - r(M * db(-7.5 * duck)[:, None] + F * db(-4.5 - 3.5 * duck)[:, None])))
    sf.write(f'{work}/mix.wav', mix, SR, subtype='PCM_24')


def join(work, out):
    # (about 11 Mbps: X re-encodes whatever it is given, and takes 1080p60 at this rate without a fuss)
    subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', f'{work}/f/%05d.jpg', '-i', f'{work}/mix.wav', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'medium',
        '-crf', '19', '-maxrate', '12M', '-bufsize', '24M', '-g', '120', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-shortest', out])
    subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', f'{work}/f/{fr(TOTAL) - 40:05d}.jpg', '-q:v', '3', out.replace('.mp4', '-poster.jpg')])


if __name__ == '__main__':
    {'picture': picture, 'sound': sound, 'join': join}[sys.argv[1]](*sys.argv[2:])
