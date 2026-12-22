"""birds.py: hunting birds (V3, lane foes): one build for the Ash Hawk and the Gale-Rider: a deep chest, a hooked beak under two
hard brows, fingered wings of three joints, talons worth looking at. Built one unit long, then sized. Origin: the middle of
the body; ahead is +Z. hawk.py and rider.py say what is their own."""
import math

import numpy as np

import face
from anim import Clip, about, sin
from kit import Foe, Rig, Paint, line, tube, fin, sheet, ss, unit, crack_at, cracks
from sdf import A, F, ball, limb, melt, rot, cavity

HD = A(0, 0.30, 0.50)
EY = {'L': A(0.130, 0.345, 0.610), 'R': A(-0.130, 0.345, 0.610)}


class Kind:
    def __init__(self, name, **k):
        self.name = name; self.size, self.span, self.chord, self.tail, self.crest, self.feet = 1.0, 1.0, 1.0, 1.0, 1.0, 1.0; self.extra = self.dress = self.bones = self.more = self.wingpaint = None; self.tris = 1.0; self.square = 300; self.atlas = 512; self.wounds = 0; self.__dict__.update(k)


def place(K):
    p = {'root': A(0, 0, 0), 'neck': A(0, 0.12, 0.28), 'head': HD, 'jaw': A(0, 0.245, 0.62), 'crest': A(0, 0.42, 0.44), 'tail': A(0, 0.03, -0.40), 'lidL': EY['L'], 'lidR': EY['R']}
    for s, n in ((1, 'L'), (-1, 'R')): p['w1' + n] = A(s * 0.16, 0.12, 0.10); p['w2' + n] = A(s * 0.55 * K.span, 0.12, 0.16); p['w3' + n] = A(s * 1.00 * K.span, 0.12, 0.08); p['leg' + n] = A(s * 0.12, -0.18, -0.06); p['foot' + n] = A(s * 0.13, -0.40, -0.10)
    return {k: v * K.size for k, v in p.items()}


def bones(K):
    p = place(K); b = [('root', None, tuple(p['root'])), ('neck', 'root', tuple(p['neck'])), ('head', 'neck', tuple(p['head']))] + [(n, 'head', tuple(p[n])) for n in ('jaw', 'crest', 'lidL', 'lidR')] + [('tail', 'root', tuple(p['tail']))]
    for n in 'LR': b += [('w1' + n, 'root', tuple(p['w1' + n])), ('w2' + n, 'w1' + n, tuple(p['w2' + n])), ('w3' + n, 'w2' + n, tuple(p['w3' + n])), ('leg' + n, 'root', tuple(p['leg' + n])), ('foot' + n, 'leg' + n, tuple(p['foot' + n]))]
    return b + (K.bones(K) if K.bones else [])


def body(): return melt(0.10, ball((0, 0, 0.02), (0.22, 0.23, 0.36)), ball((0, -0.02, 0.20), (0.225, 0.235, 0.21)), limb([(0, 0.03, -0.20), (0, 0.04, -0.52)], [0.16, 0.06], n=4), *[ball((s * 0.13, -0.17, -0.04), (0.09, 0.14, 0.13)) for s in (1, -1)])
def head(): return melt(0.030, melt(0.06, ball(HD, (0.190, 0.178, 0.205)), limb([(0, 0.04, 0.22), (0, 0.18, 0.38), (0, 0.27, 0.47)], [0.20, 0.165, 0.15], n=6)), *[limb([(s * 0.050, 0.385, 0.715), (s * 0.135, 0.440, 0.620), (s * 0.195, 0.450, 0.45)], [0.034, 0.052, 0.012], n=6) for s in (1, -1)])
def beak(): return melt(0.02, limb([(0, 0.315, 0.62), (0, 0.330, 0.76), (0, 0.275, 0.89), (0, 0.145, 0.915)], [0.108, 0.084, 0.056, 0.006], [0.094, 0.082, 0.064, 0.008], n=14))
def jaw(): return limb([(0, 0.240, 0.62), (0, 0.215, 0.74), (0, 0.205, 0.83)], [0.070, 0.050, 0.008], [0.034, 0.028, 0.008], n=7)
def foot(s): c = A(s * 0.13, -0.40, -0.10); return melt(0.02, limb([(c[0], -0.24, -0.06), tuple(c)], [0.040, 0.034], n=3), *[limb([tuple(c), tuple(c + A(x * 0.6, -0.035, z * 0.6)), tuple(c + A(x, -0.085, z)), tuple(c + A(x * 1.05, -0.155, z * 1.12))], [0.036, 0.034, 0.028, 0.004], n=8) for x, z in ((-0.075, 0.135), (0.0, 0.165), (0.075, 0.135), (0.0, -0.11))])


def wing(K, s, k):
    X = np.array([0.22, 0.42, 0.62, 0.82, 1.00, 1.22, 1.42, 1.56, 1.62, 1.60]) * K.span; Z = A(-0.54, -0.60, -0.56, -0.56, -0.66, -0.70, -0.60, -0.40, -0.14, 0.12) * K.chord
    return fin([A(s * 0.14, 0.13, 0.16), A(s * 0.55 * K.span, 0.14, 0.25), A(s * 1.0 * K.span, 0.13, 0.17), A(s * 1.22 * K.span, 0.12, 0.12)], [A(s * x, 0.12, z) for x, z in zip(X, Z)], R=k(7, 5), sub=2, dip=K.__dict__.get('dip', 0.30), bow=A(0, 0.045, 0))


def build(K, lod):
    p = place(K); S = K.size; sk = Rig(bones(K)); w = Foe(K.name, sk, lod, K.atlas); w.K, w.p = K, p; k = w.k; T = lambda d, m: k(int(d * K.tris), int(m * K.tris)); Z = lambda f: F(lambda P: S * f.f(P / S), f.lo * S, f.hi * S)
    w.blob('body', Z(body()), 'root', T(380, 220), 0.030 * S, tex=1.0); w.blob('head', Z(head()), lambda P: line(sk, P, ['neck', 'head'], 0.05 * S), T(420, 240), 0.024 * S, tex=1.3); w.blob('beak', Z(beak()), 'head', T(140, 80), 0.017 * S, tex=1.1); w.blob('jaw', Z(jaw()), 'jaw', T(60, 40), 0.014 * S, tex=0.8)
    for s, n in ((1, 'L'), (-1, 'R')):
        face.eye(w, n, s, p['lid' + n], 0.080 * S, (s * 0.62, -0.06, 0.8), 'head', 'lid' + n, R=(6, 5), C=(10, 8)); q = wing(K, s, k); J = ['w1' + n, 'w2' + n, 'w3' + n]
        def wx(P, s=s, J=J): x = np.asarray(P).reshape(-1, 3)[:, 0] * s / S / K.span; e = np.eye(len(sk.names)); a, b = ss(0.44, 0.66, x), ss(0.88, 1.10, x); return np.outer(1 - a, e[sk.index[J[0]]]) + np.outer(a * (1 - b), e[sk.index[J[1]]]) + np.outer(a * b, e[sk.index[J[2]]])
        q.P = q.P * S; w.grid('wing' + n, q, wx(q.P), 'wing', K.__dict__.get('wingtex', (260, 130)), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.12, 0, 0))
        q = tube([A(s * 0.13, 0.115, 0.14) * S, A(s * 0.55 * K.span, 0.13, 0.235) * S, A(s * 1.0 * K.span, 0.125, 0.16) * S, A(s * 1.24 * K.span, 0.12, 0.11) * S], np.array([0.070, 0.052, 0.040, 0.010]) * S, np.array([0.058, 0.042, 0.032, 0.008]) * S, C=k(6, 5), R=k(8, 6), up=(0, 1, 0)); w.grid('arm' + n, q, wx(q.P), 'arm', (120, 40))
        w.blob('foot' + n, Z(foot(s)), lambda P, n=n: line(sk, P, ['leg' + n, 'foot' + n], 0.03 * S) if False else np.where((P[:, 1] > -0.36 * S)[:, None], w.bone(P, 'leg' + n), w.bone(P, 'foot' + n)), T(190 * K.feet, 90 * K.feet), 0.018 * S, sym=False, tex=0.9)
    n = 7; a = np.linspace(-0.62, 0.62, n); L = 0.52 * K.tail; q = fin([A(0.07, 0.045, -0.42), A(-0.07, 0.045, -0.42)], [A(-np.sin(t) * L * 1.1, 0.03, -0.44 - np.cos(t) * L * (1 + 0.14 * (i % 2))) for i, t in enumerate(a)], R=k(5, 4), sub=2, dip=0.24); q.P = q.P * S; w.grid('tail', q, w.bone(q.P, 'tail'), size=(130, 100), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.12, 0, 0))
    c = K.crest; q = fin([A(0, 0.445, 0.58), A(0, 0.44, 0.44), A(0, 0.36, 0.34)], [A(0, 0.56 + 0.05 * c, 0.52 - 0.10 * c), A(0, 0.48 + 0.24 * c, 0.42 - 0.22 * c), A(0, 0.44 + 0.16 * c, 0.34 - 0.34 * c), A(0, 0.36 + 0.02 * c, 0.28 - 0.26 * c)], R=k(4, 3), sub=2, dip=0.45); q.P = q.P * S; w.grid('crest', q, w.bone(q.P, 'crest'), size=(90, 70), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.12, 0, 0))
    if K.extra: K.extra(w, k, p, S)
    w.build(K.square); return w


def edge(b, ink): b.lay(ink, np.maximum(ss(0.945, 0.98, b.v), ss(0.980, 0.993, np.abs(b.u * 2 - 1))))


def paint(w, ao, size=2048):
    """back, back2 (its shade), front, front2, bar (wing coverts), tip and hot (its light), beak, ink"""
    K, p, S = w.K, w.p, w.K.size; c = Paint(w, size); I = K.ink; b = c.on('body'); P, N = c.field_of(b, 'body'); P = P / S; b.fill(K.back); b.lay(K.front, ss(0.12, 0.02, N[:, 1] + 0.30 * P[:, 2] + 0.18 + 0.04 * np.sin(P[:, 0] * 50))); b.lay(K.front2, ss(-0.45, -0.7, N[:, 1])); rw = P[:, 2] * 11; sc = np.abs(((P[:, 0] * 10 + 0.5 * (np.floor(rw) % 2)) % 1) - 0.5) * 0.09; b.lay(K.front2, (1 - ss(0.005, 0.011, np.abs((rw % 1) / 11 - sc))) * (N[:, 1] < 0.15) * 0.9)
    if K.wounds: c.wound(b, crack_at(P * S, cracks(w.field['body'], [((s * 0.2 * S, 0.1 * S, 0.2 * S), (0, -0.4, 0.4)) for s in (1, -1)] + [((0, 0.2 * S, -0.1 * S), (0.3, 0, -0.5))], 5, n=3, step=0.07 * S, length=8, w0=0.013 * S)))
    b.done(); b = c.on('head'); P, N = c.field_of(b, 'head'); P = P / S; d = P - HD; b.fill(K.back); b.lay(K.front, ss(0.0, -0.05, d[:, 1] + 0.30 * d[:, 2] + 0.02 * np.sin(d[:, 2] * 70)) * ss(-0.10, -0.04, d[:, 2])); b.lay(K.front2, ss(-0.4, -0.75, N[:, 1])); st = np.abs(d[:, 1] - 0.030 + 0.25 * (d[:, 2] - 0.10)) < 0.038 + 0.10 * np.maximum(0, 0.08 - d[:, 2]); b.lay(I, st * (d[:, 2] > -0.16) * (np.abs(N[:, 0]) > 0.3) * 1.0); b.lay(K.brow, ss(0.100, 0.110, d[:, 1]) * (np.abs(d[:, 0]) > 0.035) * (d[:, 2] > -0.05)); b.done()
    b = c.on('beak'); P, N = c.field_of(b, 'beak'); P = P / S; b.fill(K.beak); b.lay(K.beak3, ss(0.3, 0.65, N[:, 1])); b.lay(K.beak2, ss(-0.1, -0.5, N[:, 1])); b.lay(K.beak2, ss(0.80, 0.90, P[:, 2]) * 0.8); b.lay(I, (1 - ss(0.010, 0.016, np.hypot(P[:, 2] - 0.70, (P[:, 1] - 0.345) * 2.2))) * (np.abs(N[:, 0]) > 0.3)); b.done(); b = c.on('jaw'); N = c.field_of(b, 'jaw')[1]; b.fill(K.beak2); b.lay(0xC23A58, ss(0.2, 0.5, N[:, 1])); b.done()
    for n in 'LR': b = c.on('foot' + n); P, N = c.field_of(b, 'foot' + n); y = P[:, 1] / S; b.fill(K.beak); b.lay(K.beak2, ss(-0.1, -0.6, N[:, 1])); b.lay(I, ss(-0.485, -0.497, y)); b.lay(K.back, ss(-0.30, -0.28, y)); b.done()
    b = c.on('wing'); u, v = b.u, b.v; f = np.abs(((u * 9 + 0.5) % 1) - 0.5) * 2; sc = 0.045 * np.abs(((u * 9) % 1) - 0.5) * 2; b.fill(K.back); b.lay(K.bar, ss(0.36, 0.33, v + sc)); b.lay(K.back2, (1 - ss(0.0, 0.035, np.abs(v - 0.36 + sc))) * 1.0); b.lay(K.back2, (1 - ss(0.0, 0.030, np.abs(v - 0.18 + sc))) * 0.8); b.lay(K.back2, ss(0.90, 0.97, f) * ss(0.34, 0.45, v)); h = ss(0.66, 0.72, v + 0.10 * ss(0.3, 0.9, u) - 0.05 * f); b.lay(K.tip, h * ss(0.35, 0.45, u)); h2 = ss(0.80, 0.86, v + 0.06 * ss(0.3, 0.9, u) - 0.05 * f) * ss(0.45, 0.55, u); b.lay(K.hot, h2); c.glow(b, np.maximum(h * ss(0.35, 0.45, u) * 0.45, h2 * 0.85) * K.shine)
    if K.wingpaint: K.wingpaint(c, b, u, v)
    edge(b, I); b.done(); b = c.on('arm'); b.fill(K.bar); b.lay(K.back2, (np.abs(((b.v * 9) % 1) - 0.5) < 0.10) * 0.8); b.done(); b = c.on('tail'); u, v = b.u, b.v; b.fill(K.back); f = np.abs(((u * 6 + 0.5) % 1) - 0.5) * 2; b.lay(K.back2, ss(0.90, 0.97, f)); b.lay(K.back2, (1 - ss(0.03, 0.05, np.abs(v - 0.42))) * 0.9); b.lay(K.tip, ss(0.62, 0.66, v)); b.lay(K.hot, ss(0.80, 0.84, v)); c.glow(b, ss(0.62, 0.86, v) * 0.7 * K.shine); edge(b, I); b.done()
    b = c.on('crest'); v = b.v; b.fill(K.back); b.lay(K.tip, ss(0.30, 0.42, v)); b.lay(K.hot, ss(0.62, 0.72, v)); c.glow(b, ss(0.3, 0.8, v) * 0.8 * K.shine); edge(b, I); b.done()
    if K.dress: K.dress(c, w)
    face.paint_eyes(c, w, K.iris, glow=0xFFF2A0, back=I, lidc=K.brow, lid2=K.back2, size=0.62, slit=0.15); return face.shade(c, ao, K.__dict__.get('dusk', (0.44, 0.38, 0.72)), 0.5)


# ---- the controls -------------------------------------------------------------------------------------
def rigger(K):
    S = K.size
    def rig(c, t):
        g = lambda k: c.get(k, 0.0); a = 6.283 * g('flap'); b = g('beat'); o = {'at': (g('x') * S, (g('y') - 0.06 * b * math.sin(a)) * S, g('z') * S), 'root': (g('pitch'), g('yaw'), g('roll')), 'neck': (g('neck'), g('neckY'), 0), 'head': (g('head'), g('headY'), g('headR')), 'jaw': (g('jaw'), 0, 0), 'crest': (-g('crest'), 0, 0), 'tail': (g('tail'), 0, g('tailR'))}
        for s, n in ((1, 'L'), (-1, 'R')):
            v = lambda q: g(q) + g(q + n); o['w1' + n] = about((0, 1, 0), s * v('sweep')) @ about((0, 0, 1), s * (v('wing') + 34 * b * math.sin(a))) @ about((1, 0, 0), v('twist') - 13 * b * math.cos(a)); o['w2' + n] = about((0, 1, 0), s * v('fold')) @ about((0, 0, 1), s * (v('bend') + 22 * b * math.sin(a - 0.8))); o['w3' + n] = about((0, 1, 0), s * (v('fold') * 0.8 + v('tipf'))) @ about((0, 0, 1), s * (v('bend') * 0.8 + 24 * b * math.sin(a - 1.5)))
            o['leg' + n] = (v('leg'), 0, s * v('legR')); o['foot' + n] = (v('foot'), 0, 0)
        face.lids(o, g, about)
        if K.more: K.more(o, g, t)
        return o
    return rig


K_ = lambda b, **k: dict(b, **k)
TUCK = dict(leg=60, foot=50); FLY = K_(TUCK, beat=0.55, wing=10, lid=6, cross=18); G = K_(TUCK, beat=0.9, wing=12, lid=8, cross=30, neck=6, head=-4, pitch=-8, leg=30, foot=10, crest=14)
DART = dict(beat=0, sweep=50, fold=20, tipf=14, wing=-6, bend=0, neck=-16, head=-6, leg=84, foot=60, tail=4, crest=-20)
SAT = dict(y=-0.10, pitch=-6, wing=-20, bend=-8, sweep=22, fold=14, beat=0, leg=-50, foot=20, legR=20, neck=-14, head=20, headR=18, lid=34, lidL=20, cross=-10, jaw=18, tail=10, crest=-30)
LIMP = K_(TUCK, beat=0.8, pitch=-36, roll=16, head=22, headR=20, lid=44, lidR=-40, cross=-16, jaw=26, wing=20, leg=-10, foot=0, neck=-10, crest=-30)


def flinch(n, **k): return Clip('flinch' + n, 0.42, [(0, {q: 0 for q in k}), (0.06, k), (0.18, {q: v * -0.25 for q, v in k.items()}), (0.42, {q: 0 for q in k})], add=True, loose=0.7)


def common(w=1.0, beat=0.5, guard=G):
    """`beat`: seconds a wingbeat"""
    b = beat
    return [
        Clip('idle', 6 * b, [(0, FLY), (2 * b, dict(beat=0.6)), (2.6 * b, dict(beat=0.05, wing=14)), (5 * b, dict(beat=0.05, wing=14)), (5.6 * b, dict(beat=0.6, wing=10))], loop=True, base=FLY, wave=lambda t: dict(flap=t / b, roll=7 * sin(t, 6 * b), headY=16 * sin(t, 6 * b, 0.3), tail=5 * sin(t, b))),
        Clip('guard', 2 * b, [(0, guard)], loop=True, base=guard, wave=lambda t: dict(flap=t / b, neck=4 * sin(t, b), tail=8 * sin(t, b, 0.3), leg=8 * sin(t, 2 * b))),
        Clip('move', 2 * b, [(0, K_(FLY, pitch=4, beat=0.8, cross=26))], loop=True, base=K_(FLY, pitch=4, beat=0.8, cross=26), wave=lambda t: dict(flap=t / b, neck=3 * sin(t, b, 0.2), tail=6 * sin(t, b, 0.3))),
        Clip('sp_grounded', 1.6, [(0, SAT)], loop=True, base=SAT, wave=lambda t: dict(headR=18 * sin(t, 1.6), head=9 * sin(t, 1.6, 0.25), headY=14 * sin(t, 1.6, 0.1), roll=4 * sin(t, 1.6, 0.4), wingL=9 * max(0, sin(t, 0.8)), wingR=9 * max(0, sin(t, 0.8, 0.5)), jaw=7 * sin(t, 0.8))),
        Clip('stagger', 1.5 * b, [(0, LIMP)], loop=True, base=LIMP, wave=lambda t: dict(flap=t / (b * 0.75), roll=14 * sin(t, 1.5 * b), wingL=22 * sin(t, b * 0.75), wingR=22 * sin(t, b * 0.5), legL=22 * sin(t, b * 0.5), legR=22 * sin(t, b * 0.75))),
        # folded in the air like a letter; it turns over once and comes down in a heap, one wing still up
        Clip('death', 1.5, [(0, G), (0.10, dict(pitch=-50, wing=60, beat=0, leg=-60, lid=-30, jaw=40, crest=40)), (0.35, dict(pitch=-140, roll=24, wing=64, bend=20, y=0.10)), (0.55, dict(pitch=-186, wing=30, y=-0.14, lid=90, bend=20)), (0.68, dict(y=0.06, pitch=-174)), (0.82, dict(y=-0.14, pitch=-182, wing=4, bend=2, roll=0, wingL=0)), (1.0, dict(leg=-10, foot=-30, head=-20, wingL=26)), (1.5, dict(y=-0.15, wing=0, wingL=4, jaw=20, headR=14, crest=-30))], base=G),
        flinch('F', z=-0.18, pitch=-32, wing=34, neck=-26, lid=60, jaw=30, crest=30), flinch('B', z=0.18, pitch=28, wing=28, neck=22, lid=50), flinch('L', x=-0.16, roll=38, wingL=44, headR=24, lid=60), flinch('R', x=0.16, roll=-38, wingR=44, headR=-24, lid=60),
    ]


SPR = [(['crest'], 120, 8)]
