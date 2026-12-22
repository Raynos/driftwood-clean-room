"""warden_clips.py: how the Pearl Warden moves (V3, lane foes). It grieves: slow, upright, folded in its mantle, until it strikes."""
import math

import numpy as np

import warden as M
from anim import Clip, about, sin
from sdf import A, unit

CHAIN = ['chest', 'belly', 't1', 't2', 't3', 't4', 'fluke']
_p = [A(*M.S[n]) for n in CHAIN] + [A(0, -1.98, -2.62)]; _a = [math.degrees(math.atan2(-(q - p)[2], -(q - p)[1])) for p, q in zip(_p, _p[1:])]   # how far each stretch of the tail lies back from hanging
_s = [_a[0]] + [b - a for a, b in zip(_a, _a[1:])]
_e = {s: (unit(np.cross(A(0, 1, 0), M.LOOK * A(s, 1, 1)))) for s in (1, -1)}

# the controls (degrees, and metres for x y z) and what they rest at
REST = dict(x=0, y=0, z=0, pitch=0, yaw=0, roll=0, straight=0, curl=0, tail=0, twist=0, neck=0, neckY=0, head=0, headY=0, headR=0, jaw=0, lid=0, crest=0, open=0, fwd=0, bend=0, wrap=0, openL=0, openR=0, flu=0, wag=0, wagP=0)


def rig(c, t):
    g = lambda k: c.get(k, REST[k]); o = {'at': (g('x'), g('y'), g('z')), 'root': (g('pitch'), g('yaw'), g('roll'))}; st, cu, ta = g('straight'), g('curl'), g('tail'); n = len(CHAIN)
    for i, b in enumerate(CHAIN):
        w = 0 if i == 0 else 1; o[b] = (-_s[i] * st * w - cu / (n - 1) * w + g('wagP') * math.sin(6.283 * (t * 0.0 + g('wag') - i * 0.13)) * (i / n), g('twist') if i == 0 else 0, (ta / (n - 1)) * w)
    o['neck1'] = (g('neck') * 0.45, g('neckY') * 0.4, 0); o['neck2'] = (g('neck') * 0.55, g('neckY') * 0.6, 0); o['head'] = (g('head'), g('headY'), g('headR')); o['jaw'] = (g('jaw'), 0, 0); o['crest1'] = (g('crest') * 0.7, 0, 0); o['crest2'] = (g('crest') * 0.7, 0, 0); o['flukeB'] = (g('flu'), 0, 0)
    for s, S in ((1, 'L'), (-1, 'R')):
        up = g('open') + g('open' + S); wr = g('wrap'); o['fin1' + S] = eul3(g('bend') * 0.2, -s * (g('fwd') + wr * 0.9), s * up); o['fin2' + S] = eul3(g('bend') * 0.5, -s * (g('fwd') * 0.35 + wr * 0.7), s * (up * 0.30 - wr * 0.1)); o['fin3' + S] = eul3(g('bend') * 0.6, -s * wr * 0.6, s * up * 0.22); o['fin4' + S] = eul3(g('bend') * 0.6, -s * wr * 0.4, s * up * 0.14)
        o['lid' + S] = about(-_e[s], g('lid'))
    return o


def eul3(p, y, r): return (p, y, r)


SPR = [(['fin2' + s, 'fin3' + s, 'fin4' + s], 95, 9, 0.10) for s in 'LR'] + [(['veil1' + s, 'veil2' + s, 'veil3' + s], 70, 7, 0.55) for s in 'LR'] + [(['barb1' + s, 'barb2' + s, 'barb3' + s], 60, 6, 0.6) for s in 'LR'] + [(['crest1', 'crest2'], 160, 14), (['t4', 'fluke', 'flukeB'], 130, 12)]

MOURN = dict(neck=16, head=16, lid=-14, wrap=30, open=-14, curl=14, crest=-22)
CALM = dict(neck=7, head=6, lid=0, open=2, crest=-8)
GUARD = dict(neck=-9, head=5, lid=16, open=30, fwd=12, crest=14, y=0.05, jaw=4)
SORE = dict(neck=13, head=8, lid=8, open=-4, openR=-12, openL=16, crest=-20, roll=9, headR=-9, jaw=13, curl=10, y=-0.10)
LIMP = dict(neck=34, head=6, headR=24, headY=10, lid=-16, jaw=30, openL=-6, openR=34, fwd=-4, crest=-46, curl=-50, roll=22, y=-0.50, pitch=10, bend=16, tail=-26)

w1 = lambda T, k=1.0: lambda t: dict(y=0.09 * k * sin(t, T), open=5 * k * sin(t, T, 0.18), neck=2 * k * sin(t, T, 0.3), wag=t / T, wagP=9 * k, bend=5 * k * sin(t, T, -0.1), crest=4 * k * sin(t, T, 0.4))


def flinch(n, **k): return Clip('flinch' + n, 0.46, [(0, {q: 0 for q in k}), (0.07, k), (0.20, {q: v * -0.18 for q, v in k.items()}), (0.46, {q: 0 for q in k})], add=True, loose=0.8)


CLIPS = [
    Clip('idle', 3.6, [(0, CALM), (1.5, dict(headY=7, headR=3)), (2.9, dict(headY=-6, headR=-2))], loop=True, wave=w1(3.6), base=CALM),
    # it lifts its face to the light it cannot save, and lets it fall again
    Clip('idle2', 4.4, [(0, CALM), (1.1, dict(neck=-16, head=-24, lid=18, crest=6, open=14)), (2.5, dict(neck=-18, head=-27, lid=16, crest=8, open=16)), (3.2, dict(neck=20, head=22, lid=-22, crest=-20, open=-10)), (3.8, dict(neck=19, head=21, lid=-24)), (4.4, CALM)], base=CALM, wave=lambda t: dict(y=0.06 * sin(t, 2.2))),
    Clip('mourn', 4.0, [(0, MOURN), (2.0, dict(headR=4)), (3.0, dict(headR=-3))], loop=True, base=MOURN, wave=w1(4.0, 0.55)),
    # the mantle falls open, the crest stands, and it sings the one note it has left
    Clip('enter', 2.0, [(0, MOURN), (0.30, dict(MOURN, neck=26, head=24, wrap=40, curl=26, y=-0.18)), (0.62, dict(neck=-24, head=-20, wrap=0, open=62, fwd=-18, crest=30, lid=26, jaw=10, curl=-8, y=0.30, pitch=-8)), (0.86, dict(neck=-10, head=4, open=74, fwd=4, jaw=34, y=0.22, pitch=4)), (1.45, dict(neck=-12, head=2, open=70, fwd=6, jaw=36, crest=32, headR=0)), (2.0, GUARD)], base=MOURN, wave=lambda t: dict(headR=2.2 * sin(t, 0.11)) if 0.9 < t < 1.45 else {}),
    Clip('guard', 2.2, [(0, GUARD), (1.1, dict(headY=4)), (1.7, dict(headY=-3))], loop=True, base=GUARD, wave=w1(2.2, 1.0)),
    Clip('move', 1.5, [(0, dict(GUARD, pitch=24, neck=-22, head=-8, open=10, straight=0.45)), (0.45, dict(open=44, fwd=26, bend=-14)), (0.85, dict(open=-6, fwd=-22, bend=16))], loop=True, base=dict(GUARD, pitch=24, neck=-22, head=-8, straight=0.45), lag=dict(bend=0.10), wave=lambda t: dict(wag=t / 1.5, wagP=17, y=0.07 * sin(t, 1.5, 0.2))),
    Clip('idleH', 2.4, [(0, SORE), (1.2, dict(headY=4)), (1.8, dict(headY=-2))], loop=True, base=SORE, wave=lambda t: dict(y=0.08 * sin(t, 2.4), jaw=7 * sin(t, 1.2), neck=4 * sin(t, 1.2, 0.2), openL=5 * sin(t, 2.4), wag=t / 2.4, wagP=7)),
    Clip('moveH', 1.7, [(0, dict(SORE, pitch=24, neck=-8, head=-4, straight=0.42)), (0.5, dict(openL=52, openR=4, fwd=20)), (1.0, dict(openL=-2, openR=-18, fwd=-16))], loop=True, base=dict(SORE, pitch=24, neck=-8, head=-4, straight=0.42), wave=lambda t: dict(wag=t / 1.7, wagP=14, roll=5 * sin(t, 1.7), jaw=5 * sin(t, 0.85))),
    # ---- the blows
    # the lance: it draws back and shuts itself like a spear in a sheath, then goes through
    Clip('atk_chargeThrough', 3.5, [(0, GUARD), (0.35, dict(z=-0.35, y=0.15, pitch=-10, neck=-38, head=30, open=-18, wrap=6, crest=-34, straight=0.15, jaw=0, lid=22)), (0.95, dict(z=-0.72, y=0.20, pitch=6, neck=-46, head=40, open=-32, wrap=10, crest=-46, straight=0.30, fwd=-34)), (1.10, dict(z=-0.66, pitch=16)), (1.24, dict(z=0.40, y=-0.10, pitch=84, neck=-40, head=-40, open=-34, fwd=-40, straight=1.0, crest=-50, wrap=0, jaw=8)), (2.24, dict(z=0.30, y=-0.10, pitch=84, neck=-40, head=-40, open=-34, fwd=-40, straight=1.0, crest=-50)), (2.55, dict(z=0.05, pitch=20, neck=8, head=6, open=78, fwd=34, straight=0.35, crest=26, jaw=16, y=0.05)), (2.95, dict(pitch=-9, neck=14, head=8, open=46, fwd=10, straight=0, crest=0)), (3.5, GUARD)], base=GUARD, marks=(1.1, 2.3), wave=lambda t: dict(wag=t / 0.32, wagP=9) if 1.15 < t < 2.3 else {}),
    # the tail: it turns its shoulder to you and hangs the fluke out behind, high; then all of it comes round
    Clip('atk_tailSweep', 2.25, [(0, GUARD), (0.30, dict(yaw=-26, twist=-16, tail=66, roll=10, headY=20, neckY=16, open=6, straight=0.5, openR=30)), (0.76, dict(yaw=-50, twist=-34, tail=150, roll=34, headY=34, neckY=34, straight=0.8, flu=-24, openL=-14, openR=46, y=0.10, x=-0.15, lid=22, pitch=-8, crest=30)), (0.90, dict(yaw=-52, tail=158, roll=37)), (1.02, dict(yaw=-34, twist=0, tail=40, roll=0, headY=0, neckY=0, pitch=-60, openL=30, openR=30, y=0.25)), (1.16, dict(yaw=54, twist=26, tail=-60, headY=-20, neckY=-20, roll=-8, pitch=-66, jaw=22, neck=26, head=10)), (1.25, dict(yaw=84, tail=-90, pitch=-54)), (1.55, dict(yaw=70, tail=-46, twist=8, straight=0.4, open=48, pitch=-10, neck=4)), (1.95, dict(yaw=16, tail=8, headY=4, neckY=0, roll=0, y=0)), (2.25, dict(GUARD, yaw=0, tail=0, twist=0, straight=0, flu=0, openL=0, openR=0, headY=0, pitch=0, roll=0, x=0))], base=GUARD, marks=(0.9, 1.25), lag=dict(tail=0.03)),
    # the sparks: the mantle goes up behind the crown like a halo, the pearl held to it; then all is thrown down at you
    Clip('atk_pearlSparks', 2.2, [(0, GUARD), (0.40, dict(neck=-28, head=-26, open=74, fwd=-24, crest=34, y=0.24, jaw=8, lid=-10)), (0.86, dict(neck=-36, head=-34, open=98, fwd=-30, crest=42, y=0.42, jaw=14, lid=-22, bend=-16, curl=20)), (1.0, dict(neck=-38, head=-36, y=0.44)), (1.12, dict(neck=32, head=20, open=46, fwd=62, crest=-20, y=-0.05, lid=28, jaw=34, bend=20, pitch=14, curl=-14)), (1.30, dict(neck=36, head=22, open=36, fwd=66, y=-0.10)), (1.75, dict(neck=14, open=16, fwd=20, jaw=10, pitch=4)), (2.2, dict(GUARD, bend=0, curl=0, pitch=0))], base=GUARD, marks=(1.0, 1.3), wave=lambda t: dict(open=2.4 * sin(t, 0.13)) if 0.5 < t < 1.0 else {}),
    # the call: throat to the ceiling, mantle down and back like a cape
    Clip('atk_call', 2.1, [(0, GUARD), (0.35, dict(neck=22, head=24, open=-12, y=-0.16, curl=22, lid=-10)), (0.80, dict(neck=-46, head=-50, open=-6, fwd=-52, crest=40, y=0.34, jaw=30, curl=-20, lid=-20)), (1.2, dict(neck=-50, head=-54, jaw=40, y=0.40)), (1.5, dict(neck=-50, head=-52, jaw=42, y=0.42)), (2.1, dict(GUARD, curl=0))], base=GUARD, marks=(1.2, 1.5), wave=lambda t: dict(headR=3 * sin(t, 0.12), crest=4 * sin(t, 0.15)) if 0.85 < t < 1.5 else {}),
    # the undertow: arms of cloth flung wide, then the whole chamber gathered in, twice
    Clip('atk_undertow', 2.45, [(0, GUARD), (0.45, dict(open=66, fwd=-46, neck=-20, head=-4, z=-0.10, pitch=-12, crest=28, lid=24)), (0.90, dict(open=84, fwd=-62, neck=-30, head=0, z=-0.25, pitch=-18, crest=38, y=0.16)), (1.15, dict(open=30, fwd=70, neck=10, head=-6, jaw=44, z=0.12, pitch=14, bend=18)), (1.42, dict(open=70, fwd=-10, neck=-4, jaw=40, pitch=2, bend=-14)), (1.72, dict(open=28, fwd=74, neck=12, jaw=46, pitch=14, bend=18)), (2.0, dict(open=66, fwd=-4, neck=-2, jaw=40, pitch=4, bend=-10)), (2.28, dict(open=26, fwd=74, neck=12, jaw=40, pitch=12, bend=14)), (2.45, dict(open=30, fwd=30, jaw=14))], base=GUARD, marks=(0.9, 2.3)),
    # the nova: it folds round the pearl till nothing shows but the mantle, trembling, and opens all at once
    Clip('atk_pearlNova', 2.25, [(0, GUARD), (0.50, dict(neck=38, head=34, wrap=54, open=-4, curl=74, crest=-40, lid=-26, y=-0.10, jaw=0)), (1.0, dict(neck=46, head=42, wrap=72, open=-10, curl=120, crest=-52, lid=-30, y=-0.02)), (1.10, dict(neck=48, head=44, wrap=76, curl=126)), (1.18, dict(neck=-34, head=-24, wrap=0, open=96, fwd=-8, curl=-50, crest=48, lid=30, jaw=44, y=0.22)), (1.32, dict(neck=-30, head=-18, open=92, curl=-46)), (1.70, dict(neck=22, head=18, open=6, curl=-20, crest=-16, jaw=18, y=-0.16, lid=-4)), (2.25, dict(GUARD, curl=0))], base=GUARD, marks=(1.1, 1.26), wave=lambda t: dict(roll=2.2 * sin(t, 0.09), wrap=2 * sin(t, 0.10)) if 0.55 < t < 1.1 else {}),
    # ---- beaten down
    # broken: the note cracks: flung back with every finger of the mantle spread; it folds in the middle, and hangs
    Clip('fall', 0.95, [(0, GUARD), (0.09, dict(z=-0.55, y=0.30, pitch=-34, neck=-46, head=-44, jaw=52, open=86, fwd=-46, crest=50, lid=30, curl=-30)), (0.26, dict(z=-0.72, y=0.22, pitch=-26, roll=-16, open=60)), (0.50, dict(z=-0.62, y=-0.62, pitch=26, neck=48, head=30, open=-24, openR=10, fwd=20, crest=-50, jaw=20, roll=30, curl=-60)), (0.68, dict(y=-0.42, neck=26)), (0.95, dict(LIMP, z=-0.5))], base=GUARD),
    Clip('stagger', 1.9, [(0, LIMP), (0.95, dict(headY=8, headR=18)), (1.5, dict(headY=-4))], loop=True, base=LIMP, wave=lambda t: dict(y=0.06 * sin(t, 1.9), jaw=9 * sin(t, 0.95), neck=5 * sin(t, 0.95, 0.2), roll=4 * sin(t, 1.9, 0.3))),
    Clip('tuck', 2.6, [(0, dict(MOURN, wrap=62, curl=78, neck=34, head=30))], loop=True, base=dict(MOURN, wrap=62, curl=78, neck=34, head=30), wave=w1(2.6, 0.5)),
    # it looks up once more, bows, and lays its head down with the mantle spread under it
    Clip('death', 2.5, [(0, GUARD), (0.14, dict(neck=-34, head=-30, jaw=36, open=58, fwd=-20, lid=30, crest=30, y=0.12, pitch=-14)), (0.55, dict(neck=-40, head=-38, jaw=16, open=40, lid=6, crest=10, y=0.10, pitch=-10)), (0.95, dict(neck=-36, head=-32, jaw=10, y=0.02)), (1.65, dict(neck=44, head=40, jaw=0, open=-6, fwd=44, wrap=14, lid=-34, crest=-46, y=-0.80, pitch=26, curl=46)), (2.1, dict(neck=50, head=46, open=-14, fwd=50, wrap=20, lid=-40, crest=-52, y=-1.02, pitch=30, curl=58)), (2.5, dict(neck=51, head=47, y=-1.05))], base=GUARD),
    flinch('F', z=-0.16, pitch=-9, neck=-16, head=-14, open=16, jaw=18, crest=12, lid=-20), flinch('B', z=0.16, pitch=11, neck=14, head=12, open=12, fwd=18, jaw=12, lid=-20),
    flinch('L', x=-0.14, roll=11, headR=18, neckY=-14, headY=-12, openL=26, openR=-10, jaw=12, lid=-20), flinch('R', x=0.14, roll=-11, headR=-18, neckY=14, headY=12, openR=26, openL=-10, jaw=12, lid=-20),
]
