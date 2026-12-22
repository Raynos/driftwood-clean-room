"""moth_clips.py: `flap` how far the wings beat (deg), `ph` the beat; `up` holds them up (+) or down (-), `fold` sweeps them back."""
import math

import face
from anim import Clip, about, sin
from moth import *            # noqa: F401,F403
import moth as M

K = lambda b, **k: dict(b, **k)


def rig(c, t):
    g = lambda k: c.get(k, 0.0); b = g('flap') * math.sin(6.283 * g('ph')); b2 = g('flap') * 0.8 * math.sin(6.283 * (g('ph') - 0.14)); o = {'at': (g('x'), g('y') - 0.0008 * b, g('z')), 'root': (g('pitch'), g('yaw'), g('roll')), 'head': (g('head'), g('headY'), g('headR')), 'belly': (g('belly') + 0.12 * b, g('bellyY'), 0), 'belly2': (g('belly') * 0.8 + 0.1 * b2, g('bellyY'), 0)}
    for s, n in ((1, 'L'), (-1, 'R')): v = lambda q: g(q) + g(q + n); o['w' + n] = about((0, 0, 1), s * (v('up') + b)) @ about((0, 1, 0), s * v('fold')); o['h' + n] = about((0, 0, 1), s * (v('up') * 0.85 + b2)) @ about((0, 1, 0), s * v('fold') * 0.4); o['ant' + n] = (v('ant'), 0, -s * v('antR')); o['leg' + n] = (v('leg'), 0, 0)
    face.lids(o, g, about); return o


SPR = [(['antL'], 80, 6), (['antR'], 80, 6), (['belly', 'belly2'], 60, 6)]
CALM = dict(flap=44, up=10, lid=24, cross=0, belly=6); G = dict(flap=48, up=14, lid=8, cross=24, pitch=-6, belly=14, ant=-10)
DOWN = dict(flap=10, up=-46, roll=26, pitch=20, lid=40, lidR=-30, cross=-18, belly=30, ant=50, y=-0.10, headR=16)
def beat(T, **k): return lambda t: K(dict(ph=t / T), **{q: f(t) for q, f in k.items()})
def flinch(n, **k): return Clip('flinch' + n, 0.40, [(0, {q: 0 for q in k}), (0.06, k), (0.17, {q: v * -0.3 for q, v in k.items()}), (0.40, {q: 0 for q in k})], add=True, loose=0.7)


CLIPS = [
    Clip('idle', 2.4, [(0, CALM), (1.0, dict(headY=16)), (1.7, dict(headY=-12))], loop=True, base=CALM, wave=beat(0.4, y=lambda t: 0.05 * sin(t, 1.2), roll=lambda t: 7 * sin(t, 2.4), lid=lambda t: 70 * max(0, 1 - abs(t - 1.5) / 0.08))),
    Clip('guard', 1.2, [(0, G)], loop=True, base=G, wave=beat(0.3, y=lambda t: 0.06 * sin(t, 0.6), roll=lambda t: 9 * sin(t, 1.2), x=lambda t: 0.04 * sin(t, 1.2, 0.2))),
    Clip('move', 1.0, [(0, K(G, pitch=16, up=8))], loop=True, base=K(G, pitch=16, up=8), wave=beat(0.25, y=lambda t: 0.07 * sin(t, 0.5), roll=lambda t: 12 * sin(t, 1.0))),
    Clip('stagger', 1.4, [(0, DOWN)], loop=True, base=DOWN, wave=beat(0.7, roll=lambda t: 14 * sin(t, 1.4), pitch=lambda t: 10 * sin(t, 1.4, 0.25), headR=lambda t: 14 * sin(t, 0.7))),
    Clip('fall', 0.5, [(0, G), (0.06, dict(z=-0.14, pitch=-34, up=60, flap=0, lid=-30, ant=-40)), (0.2, dict(roll=60, up=-20)), (0.5, K(DOWN, z=-0.14))], base=G),
    # swoop: all four wings clap up over its back and stay there, eyes on them wide open at you, lantern tucked under; it drops back; it comes
    Clip('atk_swoop', 1.8, [(0, G), (0.20, dict(up=78, flap=5, pitch=-26, belly=50, y=0.10, z=-0.10, lid=-6, ant=-30)), (0.62, dict(up=96, flap=3, pitch=-40, belly=66, y=0.18, z=-0.20)), (0.70, dict(z=-0.21)), (0.80, dict(up=6, fold=44, flap=4, pitch=34, belly=-20, y=0, z=0.05, ant=40, head=-20)), (1.22, dict(up=8, fold=48, pitch=26)), (1.32, dict(up=40, fold=-10, flap=30, pitch=-26, belly=20)), (1.8, K(G, fold=0, y=0, z=0, head=0))], base=G, marks=(0.7, 1.3), wave=lambda t: dict(ph=t / (0.10 if t < 0.7 else 0.3), roll=3 * sin(t, 0.09) if 0.2 < t < 0.7 else 0)),
    Clip('death', 1.4, [(0, G), (0.07, dict(pitch=-40, up=70, flap=0, lid=-30, ant=-40)), (0.35, dict(roll=100, up=30)), (0.7, dict(roll=200, up=-10, lid=60, belly=30)), (1.4, dict(roll=190, up=50, lid=92, belly=44, ant=50, leg=30, y=-0.08))], base=G, wave=lambda t: dict(ph=t / 0.12, flap=14 * max(0, 1 - t))),
    flinch('F', z=-0.12, pitch=-30, up=34, lid=60), flinch('B', z=0.12, pitch=30, up=30, lid=50), flinch('L', x=-0.12, roll=34, lid=60, upL=40), flinch('R', x=0.12, roll=-34, lid=60, upR=40),
]
