"""lanternjelly_clips.py: it goes by clenching its bell and letting go; the ribbons do the rest. The pulse: it shuts tight round its
flame and goes dark and small, shivering; then it is twice as wide and all light."""
from anim import Clip, about, sin
from lanternjelly import NR, NS, ribbon, strand
import face
import math

K = lambda b, **k: dict(b, **k)


def rig(c, t):
    g = lambda k: c.get(k, 0.0); o = {'at': (g('x'), g('y'), g('z')), 'root': (g('pitch'), g('yaw'), g('roll')), 'sq': (g('sq') * 90, 0, 0), 'cap': (g('cap'), 0, g('capR')), 'ring': (g('ring'), 0, 0)}
    for i in range(NR):
        a, _ = ribbon(i); ax = (math.cos(a), 0, -math.sin(a))
        for j in range(3): o[f'r{i}{j}'] = about(ax, -(g('out') * (0.5 if j == 0 else 0.35) + g('wave') * math.sin(6.283 * (g('ph') - j * 0.2 + i * 0.25))))
    for i in range(NS):
        a, _ = strand(i); ax = (math.cos(a), 0, -math.sin(a))
        for j in range(2): o[f's{i}{j}'] = about(ax, -(g('fan') * (0.6 if j == 0 else 0.5) + g('wave') * 0.8 * math.sin(6.283 * (g('ph') - j * 0.25 + i * 0.17))))
    face.lids(o, g, about); return o


SPR = [([f'r{i}0', f'r{i}1', f'r{i}2'], 34, 5, 0.25) for i in range(NR)] + [([f's{i}0', f's{i}1'], 44, 5, 0.2) for i in range(NS)] + [(['ring'], 60, 5)]
CALM = dict(lid=26, cross=-10, wave=9, fan=6); G = dict(lid=14, cross=20, wave=10, fan=16, pitch=6)
DOWN = dict(sq=-0.24, lid=36, lidR=-40, cross=-20, roll=24, y=-0.10, wave=6, fan=-6, out=-4, capR=20)


def swim(T, k, p0=0.0):
    """clench quick, open slow"""
    def f(t): p = (t / T) % 1; s = math.sin(math.pi * p / 0.32) if p < 0.32 else -0.35 * math.sin(math.pi * (p - 0.32) / 0.68); return dict(sq=0.16 * k * s, y=0.05 * k * math.sin(6.283 * (p - 0.12)), out=-16 * k * s, fan=-20 * k * s, ph=t / T, ring=10 * k * s)
    return f


def flinch(n, **k): return Clip('flinch' + n, 0.45, [(0, {q: 0 for q in k}), (0.06, k), (0.18, {q: v * -0.35 for q, v in k.items()}), (0.45, {q: 0 for q in k})], add=True, loose=0.7)


CLIPS = [
    Clip('idle', 2.4, [(0, CALM), (1.2, dict(roll=5))], loop=True, base=CALM, wave=lambda t: K(swim(2.4, 0.7)(t), lid=62 * max(0, 1 - abs(t - 1.7) / 0.10))),
    Clip('guard', 1.4, [(0, G)], loop=True, base=G, wave=swim(1.4, 0.9)),
    Clip('move', 1.2, [(0, K(G, pitch=22))], loop=True, base=K(G, pitch=22), wave=swim(1.2, 1.25)),
    Clip('stagger', 1.6, [(0, DOWN)], loop=True, base=DOWN, wave=lambda t: dict(roll=10 * sin(t, 1.6), pitch=8 * sin(t, 1.6, 0.25), sq=0.05 * sin(t, 0.4), ph=t / 1.6, ring=18 * sin(t, 0.8))),
    Clip('atk_pulse', 2.5, [(0, G), (0.35, dict(sq=0.26, y=0.12, pitch=0, out=-34, fan=-44, lid=50, cross=26)), (0.80, dict(sq=0.36, y=0.18, out=-42, fan=-54, lid=84, wave=0)), (0.90, dict(sq=0.32, y=0.16)), (0.98, dict(sq=-0.40, y=-0.03, out=88, fan=112, lid=-30, cross=34)), (1.10, dict(sq=-0.30, out=80, fan=100)), (1.25, dict(sq=-0.36, out=70, fan=92)), (1.65, dict(sq=0.10, out=10, fan=10, lid=40, cross=-10, wave=12)), (2.0, dict(sq=-0.05, lid=50)), (2.5, K(G, sq=0, y=0, out=0))], base=G, marks=(0.9, 1.25), wave=lambda t: dict(ph=t, roll=2.6 * sin(t, 0.07) if 0.4 < t < 0.9 else 0)),
    # the flame goes out: it swells, sighs, folds up and sinks
    Clip('death', 1.7, [(0, G), (0.10, dict(sq=-0.34, out=60, fan=80, lid=-30, pitch=-14)), (0.35, dict(sq=0.22, out=-20, fan=-20, lid=30, roll=14)), (0.8, dict(sq=-0.30, roll=38, y=-0.14, lid=80, out=20, fan=26, capR=20)), (1.7, dict(sq=-0.58, roll=62, y=-0.42, lid=90, out=8, fan=6, capR=46, wave=3))], base=G, wave=lambda t: dict(ph=t)),
    flinch('F', sq=-0.18, pitch=-28, z=-0.12, lid=60, out=26, fan=30), flinch('B', sq=-0.18, pitch=28, z=0.12, lid=50, out=26, fan=30), flinch('L', sq=-0.18, roll=30, x=-0.12, lid=60, fan=26), flinch('R', sq=-0.18, roll=-30, x=0.12, lid=60, fan=26),
]
