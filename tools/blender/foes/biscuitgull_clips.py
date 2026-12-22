"""biscuitgull_clips.py: the gull flies like a bag of flour that learned how. `flap` counts its wingbeats."""
from anim import Clip, about, sin
import face
import math

K = lambda b, **k: dict(b, **k)


def rig(c, t):
    g = lambda k: c.get(k, 0.0); a = 6.283 * g('flap'); b = g('beat'); o = {'at': (g('x'), g('y') - 0.05 * b * math.sin(a), g('z')), 'root': (g('pitch'), g('yaw'), g('roll')), 'neck': (g('neck'), g('neckY'), 0), 'head': (g('head'), g('headY'), g('headR')), 'jaw': (g('jaw'), 0, 0), 'tail': (g('tail'), 0, g('tailR'))}
    for s, n in ((1, 'L'), (-1, 'R')):
        v = lambda q: g(q) + g(q + n); o['w1' + n] = about((0, 1, 0), s * v('sweep')) @ about((0, 0, 1), s * (v('wing') + 38 * b * math.sin(a))) @ about((1, 0, 0), v('twist') - 14 * b * math.cos(a)); o['w2' + n] = about((0, 1, 0), s * v('fold')) @ about((0, 0, 1), s * (v('bend') + 26 * b * math.sin(a - 0.8))); o['w3' + n] = about((0, 1, 0), s * v('fold') * 0.8) @ about((0, 0, 1), s * (v('bend') * 0.7 + 24 * b * math.sin(a - 1.5)))
        o['leg' + n] = (v('leg'), 0, s * v('legR')); o['foot' + n] = (v('foot'), 0, 0)
    face.lids(o, g, about); return o


SPR = [(['scarf1', 'scarf2'], 55, 5, 0.2)]
TUCK = dict(leg=72, foot=60)
FLY = K(TUCK, beat=0.75, lid=-4, cross=4, wing=8); G = K(TUCK, beat=1.0, lid=8, cross=24, wing=10, neck=8, head=-6, pitch=-10, leg=46, foot=30)
SAT = dict(y=-0.10, pitch=-4, wing=-16, bend=-6, sweep=16, fold=14, beat=0, leg=-74, foot=10, legR=22, neck=-16, head=18, headR=16, lid=30, lidL=22, cross=-18, jaw=8, tail=10)
LIMP = K(TUCK, beat=0.9, pitch=-34, roll=14, head=20, headR=18, lid=40, lidR=-60, cross=-20, jaw=24, wing=20, leg=10, foot=0, neck=-10)


def flinch(n, **k): return Clip('flinch' + n, 0.42, [(0, {q: 0 for q in k}), (0.06, k), (0.18, {q: v * -0.25 for q, v in k.items()}), (0.42, {q: 0 for q in k})], add=True, loose=0.7)


CLIPS = [
    Clip('idle', 2.4, [(0, FLY), (0.95, dict(beat=0.8)), (1.15, dict(beat=0.08, wing=15)), (2.0, dict(beat=0.08, wing=15)), (2.2, dict(beat=0.8, wing=8))], loop=True, base=FLY, wave=lambda t: dict(flap=t / 0.4, roll=5 * sin(t, 2.4), headY=16 * sin(t, 2.4, 0.3), tail=5 * sin(t, 0.4))),
    Clip('guard', 0.72, [(0, G)], loop=True, base=G, wave=lambda t: dict(flap=t / 0.36, neck=5 * sin(t, 0.36), tail=9 * sin(t, 0.36, 0.3), leg=9 * sin(t, 0.72), jaw=0)),
    Clip('move', 0.72, [(0, K(FLY, pitch=4, cross=14, beat=0.9))], loop=True, base=K(FLY, pitch=4, cross=14, beat=0.9), wave=lambda t: dict(flap=t / 0.36, neck=4 * sin(t, 0.36, 0.2), tail=7 * sin(t, 0.36, 0.3))),
    # dive: it rears up and stops dead, wings high, feet out, and shows you the biscuit; then folds into a dart; then hauls out of it
    Clip('atk_dive', 1.9, [(0, G), (0.30, dict(beat=0.5, pitch=-44, wing=52, bend=14, y=0.22, z=-0.16, leg=-30, foot=-20, neck=22, head=18, lid=-26, tail=-26)), (0.62, dict(beat=0.0, pitch=-54, wing=66, bend=22, y=0.32, z=-0.24, neck=28, head=26, lid=20, cross=30)), (0.78, dict(pitch=6, wing=-8, sweep=52, fold=26, bend=0, leg=84, foot=60, neck=-14, head=-2, y=0.05, z=0.05, tail=8)), (1.32, dict(pitch=4, sweep=54, fold=26, wing=-10, beat=0, y=0, z=0.1, neck=-14, head=-2)), (1.46, dict(pitch=-40, sweep=0, fold=0, wing=42, bend=12, leg=-20, foot=-10, tail=-30, neck=18)), (1.62, dict(beat=1.2, wing=12)), (1.9, K(G, bend=0, y=0, z=0, sweep=0, fold=0, tail=0))], base=G, marks=(0.75, 1.32), wave=lambda t: dict(flap=t / 0.36, roll=2.5 * sin(t, 0.08) if 0.35 < t < 0.7 else 260 * 0 * t)),
    # missed: on its bottom in the sand, wings out like a dropped coat, counting birds
    Clip('sp_grounded', 1.6, [(0, SAT)], loop=True, base=SAT, wave=lambda t: dict(headR=20 * sin(t, 1.6), head=9 * sin(t, 1.6, 0.25), headY=16 * sin(t, 1.6, 0.1), roll=3 * sin(t, 1.6, 0.4), wingL=6 * max(0, sin(t, 0.8)), wingR=6 * max(0, sin(t, 0.8, 0.5)), legL=5 * sin(t, 0.4), jaw=5 * sin(t, 0.8))),
    Clip('stagger', 0.72, [(0, LIMP)], loop=True, base=LIMP, wave=lambda t: dict(flap=t / 0.24, roll=14 * sin(t, 0.72), wingL=22 * sin(t, 0.36), wingR=22 * sin(t, 0.24), legL=22 * sin(t, 0.24), legR=22 * sin(t, 0.36))),
    # out of the sky like a dropped pillow: over, down, one bounce, feet up
    Clip('death', 1.5, [(0, G), (0.10, dict(pitch=-50, wing=60, beat=0, leg=-60, lid=-30, jaw=40)), (0.35, dict(pitch=-150, roll=20, wing=70, y=0.10)), (0.55, dict(pitch=-190, wing=34, y=-0.18, lid=90, bend=20)), (0.68, dict(y=0.06, pitch=-176)), (0.82, dict(y=-0.18, pitch=-182, wing=6, bend=2, roll=0)), (1.0, dict(leg=-10, foot=-30, head=-20)), (1.5, dict(y=-0.19, wing=2, jaw=20, headR=14))], base=G, wave=lambda t: dict(legL=14 * sin(t, 0.18), legR=14 * sin(t, 0.18, 0.5)) if 0.8 < t < 1.25 else {}),
    flinch('F', z=-0.16, pitch=-30, wing=30, neck=-26, lid=60, jaw=20), flinch('B', z=0.16, pitch=26, wing=26, neck=22, lid=50), flinch('L', x=-0.14, roll=34, wingL=40, headR=24, lid=60), flinch('R', x=0.14, roll=-34, wingR=40, headR=-24, lid=60),
]
