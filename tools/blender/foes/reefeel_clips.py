"""reefeel_clips.py: an eel is one long line; it is drawn back like a bow and let go. `wag` counts its beats, `curl` bends the front
one way and the back the other (an S)."""
from anim import Clip, about, sin
import face
import math

K = lambda b, **k: dict(b, **k)


def rig(c, t):
    g = lambda k: c.get(k, 0.0); b = lambda i: g('beat') * math.sin(6.283 * (g('wag') - i * 0.14)); o = {'at': (g('x'), g('y'), g('z')), 'root': (g('pitch'), g('yaw'), g('roll'))}
    o['f1'] = (g('neck') * 0.4 + g('beat') * 0.3 * math.sin(6.283 * (g('wag') + 0.3)), g('curl') * 0.9 + g('hook') * 0.3 - b(-1) * 0.5, 0); o['f2'] = (g('neck') * 0.6, -g('curl') * 0.9 + g('hook') * 0.3 - b(-2) * 0.45, 0); o['head'] = (g('head'), g('headY') - g('curl') * 0.1 + b(-1.5) * 0.7, g('headR')); o['jaw'] = (g('jaw'), 0, 0)
    for i in range(1, 6): o[f't{i}'] = (g('tail') / 5 + g('beat') * 0.42 * math.sin(6.283 * (g('wag') - i * 0.16 + 0.2)), g('coil') * (1 if i < 3 else -1.15) * 0.5 + g('ring') / 5 + b(i) * (0.4 + i * 0.16), 0)
    for s, n in ((1, 'L'), (-1, 'R')): o['nos' + n] = (g('nos'), 0, -s * g('nosR'))
    face.lids(o, g, about); return o


SPR = [(['t4', 't5'], 60, 7), (['nosL'], 90, 6), (['nosR'], 90, 6)]
CALM = dict(beat=24, jaw=5, cross=6, lid=6); G = dict(beat=24, jaw=16, cross=26, lid=8, curl=20, neck=-8, head=6, nosR=10)
DOWN = dict(roll=64, beat=6, jaw=38, headY=24, cross=-20, lid=36, ring=54, curl=-20, y=-0.10, nos=40, neck=12)


def flinch(n, **k): return Clip('flinch' + n, 0.40, [(0, {q: 0 for q in k}), (0.06, k), (0.17, {q: v * -0.25 for q, v in k.items()}), (0.40, {q: 0 for q in k})], add=True, loose=0.7)


CLIPS = [
    Clip('idle', 2.2, [(0, CALM), (1.1, dict(jaw=12, headR=5))], loop=True, base=CALM, wave=lambda t: dict(wag=t / 2.2, y=0.04 * sin(t, 2.2), nosR=8 * sin(t, 1.1), lid=70 * max(0, 1 - abs(t - 1.5) / 0.09))),
    Clip('guard', 1.2, [(0, G)], loop=True, base=G, wave=lambda t: dict(wag=t / 1.2, jaw=8 * sin(t, 0.6), y=0.03 * sin(t, 1.2), nosR=9 * sin(t, 0.6))),
    Clip('move', 0.8, [(0, K(CALM, beat=30, jaw=8, cross=16))], loop=True, base=K(CALM, beat=30, jaw=8, cross=16), wave=lambda t: dict(wag=t / 0.8)),
    Clip('stagger', 1.8, [(0, DOWN)], loop=True, base=DOWN, wave=lambda t: dict(wag=t / 1.8, roll=12 * sin(t, 1.8), headR=10 * sin(t, 0.9), jaw=8 * sin(t, 0.9), nosR=18 * sin(t, 0.6))),
    # lunge: it draws back along itself into an S, mouth slowly opening to a frightening width; then it is a spear
    Clip('atk_lunge', 1.85, [(0, G), (0.45, dict(z=-0.42, curl=58, coil=40, neck=-20, head=12, jaw=30, beat=5, lid=10)), (0.90, dict(z=-0.62, y=0.08, curl=78, coil=62, neck=-26, head=8, jaw=62, beat=0, lid=-10, cross=34, nosR=26)), (1.00, dict(z=-0.60)), (1.07, dict(z=0.10, y=0, curl=0, coil=0, neck=0, head=-8, jaw=66, nos=-50, nosR=0)), (1.30, dict(z=0.12, jaw=60, beat=4)), (1.36, dict(jaw=-2, head=6, lid=30)), (1.55, dict(jaw=2, headR=16, beat=18, nos=0)), (1.85, K(G, z=0, coil=0, headR=0))], base=G, marks=(1.0, 1.35), wave=lambda t: dict(wag=t / 0.6, headR=2.4 * sin(t, 0.07) if 0.55 < t < 1.0 else 0)),
    # belly up, a slow curl round itself
    Clip('death', 1.6, [(0, G), (0.10, dict(curl=-50, jaw=60, lid=-30, neck=-26, beat=0, coil=-40)), (0.35, dict(curl=40, coil=40, roll=60)), (0.8, dict(roll=170, curl=8, coil=0, ring=70, jaw=40, lid=80, y=0.05)), (1.6, dict(roll=182, ring=130, headY=30, jaw=30, lid=90, y=0.14, nos=50))], base=G, wave=lambda t: dict(wag=t)),
    flinch('F', z=-0.18, curl=36, coil=20, jaw=30, lid=60, neck=-16), flinch('B', z=0.16, coil=-36, neck=18, lid=50, jaw=16), flinch('L', x=-0.12, hook=-50, ring=-40, roll=16, lid=60), flinch('R', x=0.12, hook=50, ring=40, roll=-16, lid=60),
]
