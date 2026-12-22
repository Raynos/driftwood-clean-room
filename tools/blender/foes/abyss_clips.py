"""abyss_clips.py: `out` lifts the ribbons, `fan` the long arms (deg at the hem; less at each joint)."""
import math

import face
from anim import Clip, about, sin
from abyss import NR, NS, ribbon, strand
from lanternjelly_clips import swim

K = lambda b, **k: dict(b, **k)


def rig(c, t):
    g = lambda k: c.get(k, 0.0); o = {'at': (g('x'), g('y'), g('z')), 'root': (g('pitch'), g('yaw'), g('roll')), 'sq': (g('sq') * 90, 0, 0), 'crown': (g('crown'), 0, g('crownR')), 'bell': (g('nod'), g('look'), g('tilt'))}
    for i in range(NR):
        a, _ = ribbon(i); ax = (math.cos(a), 0, -math.sin(a))
        for j in range(3): o[f'r{i}{j}'] = about(ax, -(g('out') * (0.5, 0.35, 0.3)[j] + g('wave') * math.sin(6.283 * (g('ph') - j * 0.2 + i * 0.25))))
    for i in range(NS):
        a, _ = strand(i); ax = (math.cos(a), 0, -math.sin(a)); fr = max(0.0, math.cos(a))
        for j in range(3): o[f's{i}{j}'] = about(ax, -((g('fan') + g('reach') * fr) * (0.6, 0.4, 0.3)[j] + g('roll_') * (0.2, 1.0, 1.2)[j] + g('wave') * 0.8 * math.sin(6.283 * (g('ph') - j * 0.22 + i * 0.17)))) @ about((0, 1, 0), g('twist') * (j == 0))
    face.lids(o, g, about); return o


SPR = [([f'r{i}0', f'r{i}1', f'r{i}2'], 26, 4.5, 0.25) for i in range(NR)] + [([f's{i}0', f's{i}1', f's{i}2'], 34, 4.5, 0.15) for i in range(NS)]
CALM = dict(lid=34, cross=-4, wave=8, fan=8, nod=6); G = dict(lid=16, cross=26, wave=9, fan=20, pitch=4)
DOWN = dict(sq=-0.20, lid=40, lidR=-36, cross=-20, roll=30, y=-0.14, wave=6, fan=-4, out=-4, crown=10, crownR=30)
def flinch(n, **k): return Clip('flinch' + n, 0.5, [(0, {q: 0 for q in k}), (0.07, k), (0.20, {q: v * -0.3 for q, v in k.items()}), (0.5, {q: 0 for q in k})], add=True, loose=0.7)


CLIPS = [
    Clip('idle', 3.6, [(0, CALM), (1.2, dict(look=14, tilt=6)), (2.6, dict(look=-12, tilt=-5))], loop=True, base=CALM, wave=lambda t: K(swim(3.6, 0.6)(t), lid=54 * max(0, 1 - abs(t - 2.4) / 0.14))),
    Clip('guard', 2.0, [(0, G)], loop=True, base=G, wave=swim(2.0, 0.8)),
    Clip('move', 1.7, [(0, K(G, pitch=20))], loop=True, base=K(G, pitch=20), wave=swim(1.7, 1.2)),
    Clip('stagger', 2.0, [(0, DOWN)], loop=True, base=DOWN, wave=lambda t: dict(roll=9 * sin(t, 2.0), pitch=8 * sin(t, 2.0, 0.25), sq=0.04 * sin(t, 0.5), ph=t / 2.0, crownR=8 * sin(t, 1.0))),
    Clip('fall', 0.6, [(0, G), (0.07, dict(sq=-0.24, pitch=-34, z=-0.2, fan=90, out=60, lid=-30, crown=-30)), (0.25, dict(sq=0.2, roll=50)), (0.6, K(DOWN, z=-0.18, pitch=0))], base=G),
    # sting: every arm goes up over her head, all at once, like a parasol blown inside out, and she rises on it; then they come down round you
    Clip('atk_sting', 2.6, [(0, G), (0.25, dict(sq=-0.16, fan=70, y=-0.06, nod=-10)), (0.70, dict(sq=0.16, fan=178, roll_=-16, out=30, y=0.16, nod=-20, lid=-6, wave=3)), (0.80, dict(fan=184, y=0.18)), (0.92, dict(sq=-0.26, fan=66, roll_=20, reach=30, y=-0.12, nod=20, out=60)), (1.2, dict(fan=40, reach=20, sq=0.06)), (1.6, dict(fan=0, reach=0, y=-0.04, lid=44, nod=8, out=0)), (2.6, K(G, sq=0, y=0, roll_=0, out=0, nod=0))], base=G, marks=(0.8, 1.2), wave=lambda t: dict(ph=t, tilt=2 * sin(t, 0.08) if 0.35 < t < 0.8 else 0)),
    # sparks: she shuts: skirt in, arms wound tight round themselves beneath her, thin as a candle, and turns; then opens, and lets them go
    Clip('atk_sparks', 2.2, [(0, G), (0.30, dict(sq=0.26, fan=-24, out=-20, twist=40, yaw=60, lid=60, nod=10)), (0.90, dict(sq=0.44, fan=-34, out=-26, twist=90, yaw=300, lid=86, nod=16, wave=1, y=0.12)), (1.0, dict(sq=0.46, yaw=360)), (1.08, dict(sq=-0.26, fan=104, out=80, twist=0, yaw=360, lid=-24, nod=-20, y=0, wave=6)), (1.2, dict(sq=-0.18, fan=96)), (1.6, dict(sq=0.06, fan=30, out=10, lid=30)), (2.2, K(G, sq=0, nod=0, out=0, yaw=360))], base=G, marks=(1.0, 1.2), wave=lambda t: dict(ph=t)),
    # a curtsey, all the way down
    Clip('death', 1.8, [(0, G), (0.10, dict(sq=-0.24, fan=90, out=70, lid=-30, pitch=-20, crown=-20)), (0.40, dict(sq=0.16, fan=10, out=0, lid=40, roll=14, pitch=0)), (1.0, dict(sq=-0.36, roll=34, y=-0.4, lid=84, fan=40, out=30, crownR=30)), (1.8, dict(sq=-0.60, roll=56, y=-0.75, lid=92, fan=16, out=10, crownR=60, wave=3))], base=G, wave=lambda t: dict(ph=t)),
    flinch('F', sq=-0.12, pitch=-24, z=-0.16, lid=60, out=26, fan=34), flinch('B', sq=-0.12, pitch=24, z=0.16, lid=50, out=26, fan=34), flinch('L', sq=-0.12, roll=26, x=-0.16, lid=60, fan=30), flinch('R', sq=-0.12, roll=-26, x=0.16, lid=60, fan=30),
]
