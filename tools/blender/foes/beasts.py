"""beasts.py: four-footed foes (V3, lane foes): bones, legs whose feet stay where they are put, and what every beast does. The
bodies themselves are in skink.py and hound.py. Origin: on the ground under the middle; ahead is +Z."""
import math

import numpy as np

import face
from anim import Clip, about, sin
from crabs import two
from kit import unit
from pose import eul
from sdf import A

LEGS = ('FL', 'FR', 'BL', 'BR')


def bones(p, tails=3, more=()):
    """`p` joints: root chest neck head jaw lidL t1.. and hip/knee/foot of FL and BL (the right side is their mirror)"""
    m = A(-1, 1, 1); q = dict(p); q['lidR'] = p['lidL'] * m
    for j in ('hip', 'knee', 'foot'):
        for a in 'FB': q[j + a + 'R'] = p[j + a + 'L'] * m
    b = [('root', None), ('chest', 'root'), ('neck', 'chest'), ('head', 'neck'), ('jaw', 'head'), ('lidL', 'head'), ('lidR', 'head')] + [(f't{i + 1}', 'root' if i == 0 else f't{i}') for i in range(tails)]
    for l in LEGS: b += [('hip' + l, 'chest' if l[0] == 'F' else 'root'), ('knee' + l, 'hip' + l), ('foot' + l, 'knee' + l)]
    return [(n, par, tuple(q[n])) for n, par in b] + list(more), q


def rigger(p, S, tails=3, more=None, bend=(1, -1)):
    """`bend`: which way the front and hind knees point (+1 ahead)"""
    O, C = p['root'], p['chest']
    def rig(c, t):
        g = lambda k: c.get(k, 0.0); at = A(g('x'), g('y'), g('z')) * S; B = eul((g('pitch'), g('yaw'), g('roll'))); Ch = eul((g('arch'), g('twist'), 0)); BC = B @ Ch; o = {'at': tuple(at), 'root': B, 'chest': Ch, 'neck': (g('neck'), g('neckY'), 0), 'head': (g('head'), g('headY'), g('headR')), 'jaw': (g('jaw'), 0, 0)}
        for i in range(1, tails + 1): o[f't{i}'] = (g('tail') / tails + g('tailC'), g('tailY') / tails + g('wagA') * math.sin(6.283 * (g('wag') - i * 0.16)), 0)
        X = O + at; XC = X + B @ (C - O)
        for l in LEGS:
            s = 1 if l[1] == 'L' else -1; F = l[0] == 'F'; v = lambda q: g(q) + g(q + l[0]) + g(q + l); h, kn, f = p['hip' + l], p['knee' + l], p['foot' + l]; R, Rp = (BC, XC - BC @ C) if F else (B, X - B @ O); Hw = Rp + R @ h
            ph = (g('gait') + {'FL': 0.0, 'BR': 0.06, 'FR': 0.5, 'BL': 0.56}[l] * (1 - g('gallop')) + g('gallop') * {'FL': 0.0, 'FR': 0.12, 'BL': 0.5, 'BR': 0.62}[l]) % 1.0; st = 1 - ph / 0.55 * 2 if ph < 0.55 else -1 + (ph - 0.55) / 0.45 * 2; up = 0 if ph < 0.55 else math.sin((ph - 0.55) / 0.45 * math.pi)
            tgt = f + A(s * v('wide'), up * g('step') + v('lift'), st * g('stride') + v('reach')) * S; tgt = tgt + (0 if g('air') == 0 else g('air') * (Rp + R @ (f + A(0, 0.10, v('airz')) * S) - tgt))
            l1, l2 = np.linalg.norm(kn - h), np.linalg.norm(f - kn); d = tgt - Hw; D = min(max(np.linalg.norm(d), abs(l1 - l2) * 1.02 + 1e-4), (l1 + l2) * 0.999); dn = unit(d); pole = R @ A(s * 0.25, 0, bend[0] if F else bend[1]); m = unit(pole - dn * (pole @ dn)); ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D); kw = Hw + dn * l1 * ca + m * l1 * math.sqrt(max(0, 1 - ca * ca)); fw = Hw + dn * D
            nr, nw = np.cross(kn - h, f - kn), np.cross(kw - Hw, fw - kw); nw = nw if np.linalg.norm(nw) > 1e-9 else R @ nr; R1 = two(kw - Hw, nw) @ two(kn - h, nr).T; R2 = two(fw - kw, nw) @ two(f - kn, nr).T; o['hip' + l] = R.T @ R1; o['knee' + l] = R1.T @ R2; o['foot' + l] = R2.T @ (np.eye(3) * (1 - 0) if g('air') < 0.5 else R @ eul((v('paw') + 30, 0, 0)))
        face.lids(o, g, about)
        if more: more(o, g, t)
        return o
    return rig


K_ = lambda b, **k: dict(b, **k)


def flinch(n, **k): return Clip('flinch' + n, 0.40, [(0, {q: 0 for q in k}), (0.06, k), (0.17, {q: v * -0.25 for q, v in k.items()}), (0.40, {q: 0 for q in k})], add=True, loose=0.7)


def common(calm, guard, trot=0.44, breath=2.0):
    down = dict(y=-0.26, roll=16, pitch=6, neck=26, head=10, headR=20, lid=36, lidR=-30, cross=-16, jaw=24, wideF=0.10, wideB=0.12, tail=-10)
    return [
        Clip('idle', breath * 2, [(0, calm), (breath * 0.9, dict(headY=16, headR=5)), (breath * 1.5, dict(headY=-12, headR=0))], loop=True, base=calm, wave=lambda t: dict(y=0.012 * sin(t, breath), wag=t / breath, lid=70 * max(0, 1 - abs(t - 1.2) / 0.08))),
        Clip('guard', breath * 0.7, [(0, guard)], loop=True, base=guard, wave=lambda t: dict(y=0.018 * sin(t, breath * 0.35), wag=t / (breath * 0.35), jaw=6 * sin(t, breath * 0.35), headR=3 * sin(t, breath * 0.7))),
        Clip('move', trot, [(0, K_(guard, pitch=2))], loop=True, base=K_(guard, pitch=2), wave=lambda t: dict(gait=t / trot, stride=0.26, step=0.16, gallop=1, y=0.07 * sin(t, trot, 0.1), pitch=8 * sin(t, trot, 0.30), arch=10 * sin(t, trot, 0.55), wag=t / trot, neck=-7 * sin(t, trot, 0.30))),
        Clip('stagger', 1.6, [(0, down)], loop=True, base=down, wave=lambda t: dict(roll=8 * sin(t, 1.6), headR=16 * sin(t, 1.6, 0.2), head=8 * sin(t, 0.8), headY=14 * sin(t, 1.6, 0.4), wag=t / 1.6)),
        Clip('fall', 0.7, [(0, guard), (0.07, dict(y=0.20, pitch=-34, z=-0.16, air=0.7, jaw=50, lid=-30, head=-20, tail=40)), (0.22, dict(y=0.16, roll=50, z=-0.26)), (0.40, dict(y=-0.34, roll=30, pitch=10, air=0, wideF=0.16, wideB=0.2, lid=70)), (0.7, K_(down, z=-0.24))], base=guard),
        # bowled over, once round, and flat on its side
        Clip('death', 1.3, [(0, guard), (0.07, dict(y=0.16, pitch=-30, air=1, jaw=50, lid=-30, head=-24)), (0.30, dict(y=0.10, roll=100, pitch=0, tail=30)), (0.45, dict(y=-0.24, roll=96, lid=60)), (0.6, dict(y=-0.14, roll=86)), (0.75, dict(y=-0.25, roll=92, head=20, jaw=24)), (1.3, dict(y=-0.26, roll=94, lid=92, neck=20, tail=0, pawF=40, pawB=40))], base=guard),
        flinch('F', z=-0.12, pitch=-12, head=-34, neck=-16, lid=60, jaw=30), flinch('B', z=0.12, pitch=10, head=20, lid=50, tail=40), flinch('L', x=-0.10, roll=20, headR=24, neckY=-26, lid=60), flinch('R', x=0.10, roll=-20, headR=-24, neckY=26, lid=60),
        # it ran itself into the bank: sat down, seeing stars
        Clip('sp_dazed', 1.6, [(0, K_(down, pitch=-22, y=-0.16, neck=-6))], loop=True, base=K_(down, pitch=-22, y=-0.16, neck=-6), wave=lambda t: dict(headR=22 * sin(t, 0.8), headY=20 * sin(t, 0.8, 0.25), jaw=6 * sin(t, 0.8))),
    ]


def charge(guard, wind, act, rec):
    """head down, haunches up, one forefoot raking the ground again and again; then everything behind the forehead"""
    w, h = wind, wind + act; LOW = dict(pitch=16, y=-0.04, z=-0.16, neck=34, head=26, jaw=0, lid=10, cross=44, tail=60, wagA=0)
    return Clip('atk_charge', h + rec, [(0, guard), (0.35 * w, LOW), (w * 0.95, dict(z=-0.26, y=-0.08, pitch=20)), (w, dict(z=-0.27)), (w + 0.12 * act, dict(z=0.05, pitch=4, y=0.02, neck=30, head=14, tail=-10)), (h, dict(z=0.05)), (h + 0.3 * rec, dict(pitch=-12, neck=0, head=0, z=0.02)), (h + rec, K_(guard, z=0, tail=0))], base=guard, marks=(w, h),
                wave=lambda t: dict(liftFR=0.12 * max(0, sin(t, 0.24)), reachFR=-0.16 * sin(t, 0.24, 0.25)) if 0.25 * w < t < w else dict(gait=t / 0.26, stride=0.34, step=0.18, gallop=1, y=0.06 * sin(t, 0.26), pitch=7 * sin(t, 0.26, 0.3), arch=10 * sin(t, 0.26, 0.55)) if w <= t < h else {})
