"""wisp_clips.py: `spin` turns the shards about it (deg), `out` tips each away from it, `gather` slides the ring up over it (+90: a crown)."""
import math

import face
from anim import Clip, about, sin
from wisp import NS, sa

K = lambda b, **k: dict(b, **k)


def rig(c, t):
    g = lambda k: c.get(k, 0.0); o = {'at': (g('x'), g('y'), g('z')), 'root': (g('pitch'), g('yaw'), g('roll')), 'core': (g('nod'), g('look'), g('tilt')), 'hair': (g('hair'), 0, g('hairR')), 'ring': (g('ringX'), g('spin'), g('ringZ'))}
    for i in range(NS):
        a = sa(i); ax = (math.cos(a), 0, -math.sin(a)); o[f'o{i}'] = about(ax, -(g('gather') + g('bob') * math.sin(6.283 * (g('ph') + i * 0.37)))) @ about((0, 1, 0), g('bunch') * (((sa(i) + math.pi) % (2 * math.pi)) - math.pi)); o[f's{i}'] = about(ax, -g('out')) @ about((0, 1, 0), g('whirl') * (1 if i % 2 else -1))
    face.lids(o, g, about); return o


SPR = [(['hair'], 90, 6)]
CALM = dict(lid=20, cross=10, bob=10, ringX=20); G = dict(ringX=20, lid=6, cross=34, bob=8, out=14, nod=-4)
DOWN = dict(ringX=0, gather=-52, out=60, lid=40, lidR=-30, cross=-20, tilt=26, y=-0.14, hair=60, bob=5)
def flinch(n, **k): return Clip('flinch' + n, 0.40, [(0, {q: 0 for q in k}), (0.06, k), (0.17, {q: v * -0.3 for q, v in k.items()}), (0.40, {q: 0 for q in k})], add=True, loose=0.7)


CLIPS = [
    Clip('idle', 3.6, [(0, CALM), (1.4, dict(look=22)), (2.6, dict(look=-18))], loop=True, base=CALM, wave=lambda t: dict(spin=360 * t / 3.6, ph=t / 1.8, y=0.05 * sin(t, 1.8), hairR=8 * sin(t, 0.9), lid=70 * max(0, 1 - abs(t - 2.0) / 0.08))),
    Clip('guard', 1.2, [(0, G)], loop=True, base=G, wave=lambda t: dict(spin=360 * t / 1.2, ph=t / 0.6, y=0.04 * sin(t, 0.6), hairR=12 * sin(t, 0.3), tilt=5 * sin(t, 1.2))),
    Clip('move', 1.0, [(0, K(G, pitch=20, ringX=30, hair=-40))], loop=True, base=K(G, pitch=20, ringX=30, hair=-40), wave=lambda t: dict(spin=360 * t, ph=t / 0.5, y=0.04 * sin(t, 0.5), hairR=10 * sin(t, 0.25))),
    # the shards have dropped to the end of whatever holds them; the lights are nearly out
    Clip('stagger', 1.6, [(0, DOWN)], loop=True, base=DOWN, wave=lambda t: dict(spin=40 * sin(t, 1.6), ph=t / 0.8, tilt=16 * sin(t, 1.6), nod=10 * sin(t, 1.6, 0.25), hairR=20 * sin(t, 0.4) * (sin(t, 1.6) > 0.5))),
    Clip('fall', 0.45, [(0, G), (0.05, dict(gather=50, out=90, z=-0.16, nod=-40, lid=-30, whirl=200)), (0.45, K(DOWN, z=-0.14, nod=0, whirl=360))], base=G),
    # zap: the shards leave off going round, stand up over it point to point like a tower, and hum; it goes small and dark under them; they come down pointing at you
    Clip('atk_zap', 1.85, [(0, K(G, spin=0)), (0.28, dict(ringX=0, spin=200, gather=62, out=-50, nod=16, y=-0.06, lid=40, bob=2)), (0.80, dict(spin=300, gather=80, out=-78, nod=24, y=-0.12, lid=56, hair=-20, bob=0)), (0.90, dict(ringX=0, spin=306, gather=82)), (0.94, dict(gather=0, out=0, ringX=90, nod=-20, y=0.05, z=0.12, lid=-24)), (1.05, dict(ringX=88, z=0.02)), (1.35, dict(ringX=40, spin=420, z=0)), (1.85, K(G, spin=720, ringX=20, y=0, hair=0))], base=K(G, spin=0), marks=(0.9, 1.05), wave=lambda t: dict(ph=t / 0.5, x=0.008 * sin(t, 0.05) if 0.3 < t < 0.9 else 0, hairR=26 * sin(t, 0.09) if 0.3 < t < 1.1 else 0, whirl=t * 200)),
    # blink: all the shards clap in on it
    Clip('sp_blink', 0.7, [(0, G), (0.30, dict(gather=86, out=-86, whirl=300, lid=80)), (0.40, dict(gather=86, whirl=420)), (0.52, dict(gather=-10, out=40, whirl=700, lid=-20)), (0.7, K(G, whirl=720))], base=G, wave=lambda t: dict(spin=t / 0.7 * 360)),
    # it cracks from side to side; the weather gets out; the glass falls down
    Clip('death', 1.4, [(0, G), (0.07, dict(gather=40, out=90, nod=-40, lid=-30, whirl=0)), (0.30, dict(gather=20, whirl=500, tilt=70, lid=30)), (0.7, dict(gather=-70, out=90, whirl=700, tilt=130, y=-0.20, lid=80, hair=70)), (1.4, dict(gather=-84, whirl=760, tilt=150, y=-0.34, lid=92, hair=90))], base=G, wave=lambda t: dict(spin=60 * t)),
    flinch('F', z=-0.12, nod=-36, out=40, lid=60, hair=50), flinch('B', z=0.12, nod=36, out=40, lid=50, hair=-50), flinch('L', x=-0.12, tilt=40, ringZ=30, out=30, lid=60), flinch('R', x=0.12, tilt=-40, ringZ=-30, out=30, lid=60),
]
