"""puddlejelly_clips.py: the jelly is all weight and no bones: everything is squash, stretch and what comes after. The sim carries
it through the air in its flop; the hop of its walk is ours."""
from anim import Clip, about, sin
from sdf import A
import face
import math

K = lambda b, **k: dict(b, **k)


def rig(c, t):
    g = lambda k: c.get(k, 0.0); o = {'at': (g('x'), g('y'), g('z')), 'root': (g('pitch'), g('yaw'), g('roll')), 'sq': (g('sq') * 90, 0, 0), 'b1': (g('lean') * 0.4, g('twist') * 0.4, g('side') * 0.4), 'b2': (g('lean') * 0.6, g('twist') * 0.6, g('side') * 0.6), 'tip': (g('tip'), 0, g('tipR')), 'tip2': (g('tip') * 0.8, 0, g('tipR')), 'umb': (g('umb'), g('spin'), g('umbR'))}
    for s, n in ((1, 'L'), (-1, 'R')): v = lambda q: g(q) + g(q + n); o['arm' + n] = (-v('up') * 0.5, 0, s * v('up'))
    face.lids(o, g, about); return o


SPR = [(['tip', 'tip2'], 90, 6), (['umb'], 150, 7)]
CALM = dict(lid=-12, cross=-4); G = dict(lid=6, cross=22, up=34, lean=6)
DOWN = dict(sq=-0.42, lid=34, lidL=20, cross=-14, up=-20, lean=10, umb=26, umbR=20)
hop = lambda T, h: (lambda t: (lambda p: dict(y=h * max(0, math.sin(6.283 * p)) ** 0.8, sq=0.24 * max(0, math.sin(6.283 * p + 0.6)) - 0.34 * max(0, -math.sin(6.283 * p)) ** 0.8, lean=9 * math.cos(6.283 * p), up=30 * math.sin(6.283 * p), tip=-26 * math.cos(6.283 * p), umb=-14 * math.cos(6.283 * p)))(t / T))


def flinch(n, **k): return Clip('flinch' + n, 0.45, [(0, {q: 0 for q in k}), (0.06, k), (0.16, {q: v * -0.45 for q, v in k.items()}), (0.28, {q: v * 0.18 for q, v in k.items()}), (0.45, {q: 0 for q in k})], add=True, loose=0.7)


CLIPS = [
    Clip('idle', 3.2, [(0, CALM), (1.6, dict(side=5))], loop=True, base=CALM, wave=lambda t: dict(sq=0.045 * sin(t, 1.6), side=3 * sin(t, 3.2), tipR=9 * sin(t, 3.2, 0.2), umbR=4 * sin(t, 1.6, 0.2), up=6 * sin(t, 1.6), lid=80 * max(0, 1 - abs(t - 2.5) / 0.09))),
    # it looks up at its umbrella, sets it spinning, and is delighted
    Clip('idle2', 3.2, [(0, CALM), (0.4, dict(lean=-13, lid=-24, sq=0.12, up=20)), (0.7, dict(up=80, sq=0.05)), (0.8, dict(spin=0)), (2.0, dict(spin=720, sq=0.14, lid=30, up=84)), (2.3, dict(sq=-0.16, up=10, lean=0)), (2.5, dict(sq=0.10)), (3.2, K(CALM, sq=0, up=0, spin=720))], base=CALM, wave=lambda t: dict(sq=0.05 * sin(t, 0.3), side=6 * sin(t, 0.6)) if 0.9 < t < 2.1 else {}),
    Clip('guard', 1.1, [(0, G)], loop=True, base=G, wave=lambda t: dict(sq=0.07 * sin(t, 0.55), side=5 * sin(t, 1.1), up=10 * sin(t, 0.55), umbR=5 * sin(t, 1.1))),
    Clip('move', 0.72, [(0, K(G, lean=10))], loop=True, base=K(G, lean=10), wave=hop(0.72, 0.38)),
    Clip('stagger', 1.6, [(0, DOWN)], loop=True, base=DOWN, wave=lambda t: dict(side=11 * sin(t, 1.6), lean=8 * sin(t, 1.6, 0.25), sq=0.05 * sin(t, 0.4), tipR=20 * sin(t, 0.8), umbR=9 * sin(t, 0.8))),
    # flop: it gathers itself into a pancake, shaking, one eye on where you stand; springs; and comes down all at once
    Clip('atk_flop', 1.9, [(0, G), (0.30, dict(sq=-0.46, lean=-8, up=-30, lid=22, cross=30, umb=-20)), (0.56, dict(sq=-0.54, lean=-12, umb=-28)), (0.65, dict(sq=0.42, lean=14, up=80, lid=-24, umb=30)), (0.80, dict(sq=0.30, pitch=20, up=96, umb=40, lean=0)), (0.93, dict(sq=0.24, pitch=34)), (1.00, dict(sq=-0.66, pitch=0, up=70, lid=64, umb=-34, cross=-6)), (1.14, dict(sq=-0.40, umb=20)), (1.26, dict(sq=-0.62, umb=-10)), (1.55, dict(sq=-0.44, up=10, lid=36, umb=0)), (1.72, dict(sq=0.14)), (1.9, K(G, sq=0))], base=G, marks=(0.65, 1.00), wave=lambda t: dict(side=3 * sin(t, 0.07)) if 0.25 < t < 0.56 else {}),
    # it bursts like a puddle someone jumped in, and the umbrella settles on what is left
    Clip('death', 1.3, [(0, G), (0.08, dict(sq=0.55, lid=-30, up=100, umb=-20)), (0.22, dict(sq=0.35, side=16)), (0.40, dict(sq=-0.74, side=0, lid=70, up=30, umb=30)), (0.54, dict(sq=-0.60)), (0.70, dict(sq=-0.80, umb=60)), (1.3, dict(sq=-0.88, up=-20, lid=88, umb=74, umbR=20))], base=G),
    flinch('F', sq=-0.22, lean=-22, z=-0.10, lid=50, tip=-40, up=40), flinch('B', sq=-0.20, lean=24, z=0.10, lid=40, tip=40), flinch('L', sq=-0.20, side=24, x=-0.10, lid=50, tipR=36, upL=50), flinch('R', sq=-0.20, side=-24, x=0.10, lid=50, tipR=-36, upR=50),
]
