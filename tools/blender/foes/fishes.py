"""fishes.py: things that swim and bite (V3, lane foes): one build: a body lofted from its outline, cut along the mouth into a
skull and a jaw, teeth set along the cut, fins with rays, a spine that swims. Each fish's own file gives its outline (`Z` tail to
nose, half width `W`, half height `H`, middle `Y`), colours and temper. In metres; ahead is +Z."""
import math

import numpy as np

import face
from anim import Clip, about, sin
from kit import Foe, Rig, Paint, tube, fin, sheet, crom, ss, unit
from sdf import A, F, ball, limb, melt, rot, cavity

INK = 0x1C1238


class Kind:
    def __init__(self, name, **k):
        self.name = name; self.tris, self.square, self.atlas, self.fat = 1.0, 300, 512, 2.0; self.extra = self.dress = self.bones = self.more = None; self.tails = 3; self.mark = (0, 0, 0.15, 0); self.h = 0.03; self.eyeopt = dict(size=0.66); self.slope = 0.0; self.teeth = (); self.fins = {}; self.brow = 1.0; self.out = 0.0; self.dusk = (0.42, 0.38, 0.74); self.gum = 0xD83A6E; self.throat = 0x3A0A34; self.__dict__.update(k)
        z = np.linspace(0, 1, 60); self.zz = crom(np.asarray(self.Z, float)[:, None], z)[:, 0]; self.zz = np.maximum.accumulate(self.zz + np.arange(60) * 1e-6); self.ww, self.hh, self.yy = (crom(np.asarray(q, float)[:, None], z)[:, 0] for q in (self.W, self.H, self.Y)); self.ww, self.hh = np.maximum(self.ww, 0.006), np.maximum(self.hh, 0.006)
    def at(self, z): return np.interp(z, self.zz, self.ww), np.interp(z, self.zz, self.hh), np.interp(z, self.zz, self.yy)
    def cut(self, z): return self.jaw[1] + self.slope * (z - self.jaw[0])
    def rim(self, z, k=0.90):
        """where the mouth's edge is at z: half width there and its height"""
        w, h, y = self.at(z); m = self.cut(z); return float(k * w * np.sqrt(max(0.0, 1 - ((m - y) / h) ** 2))), float(m)


def loft(K):
    def f(P):
        z = P[:, 2]; w, h, y = K.at(z); n = K.fat; k = (np.abs(P[:, 0] / w) ** n + np.abs((P[:, 1] - y) / h) ** n) ** (1 / n); return np.maximum((k - 1) * np.minimum(w, h) * 0.75, np.maximum(K.zz[0] - z, z - K.zz[-1]))
    m = 0.03; return F(f, A(-K.ww.max() - m, (K.yy - K.hh).min() - m, K.zz[0] - m), A(K.ww.max() + m, (K.yy + K.hh).max() + m, K.zz[-1] + m))


def split(K):
    """(skull and body, jaw)"""
    B = loft(K); zc = K.jaw[0]; below = lambda P, back=0.0: np.maximum(P[:, 1] - K.cut(P[:, 2]), (zc - back + 0.25 * np.clip(K.cut(P[:, 2]) - P[:, 1], 0, 1) - P[:, 2]) * 0.8); g = 0.004
    up = F(lambda P: np.maximum(B.f(P), -below(P) + g), B.lo, B.hi); lo = F(lambda P: np.maximum(B.f(P), below(P, 0.035 * K.long) + g), A(B.lo[0], B.lo[1], zc - 0.05 * K.long - 0.03), B.hi)
    if K.brow: 
        for s in (1, -1): e = A(s * K.eye[0][0], *K.eye[0][1:]); r = K.eye[1] * K.brow; tu_ = limb([e + A(-s * 0.15, 0.62, 1.05) * r, e + A(s * 0.30, 1.05, 0.25) * r, e + A(s * 0.20, 0.85, -0.95) * r], [0.26 * r, 0.40 * r, 0.08 * r], n=6); up = melt(0.25 * r, up, tu_)
    return up, lo


def teeth(K, w, k):
    """each tooth its own little cone: cut from the sculpt they were the first thing a phone lost"""
    for i, (z, down, ln, r) in enumerate(K.teeth):
        x, y = K.rim(z, 0.86 + 0.12 * K.out); d = -1 if down else 1; r = r * 1.15; ln = ln * 1.15
        for s in (1, -1) if x > r * 0.7 else (0,): q = tube([(s * x, y - d * r * 0.6, z), (s * (x * 1.02 + ln * 0.14 * K.out), y + d * ln * 0.5, z + ln * 0.10), (s * (x * 1.04 + ln * 0.22 * K.out), y + d * ln, z + ln * (0.12 + 0.25 * K.out))], [r, r * 0.72, r * 0.06], C=k(5, 4), R=3, up=(0.1, 0.1, 1)); w.grid(f'tooth{i}{s}', q, w.bone(q.P, 'head' if down else 'jaw'), 'tooth', (24, 40), ink=0.55)


def bones(K):
    b = [('root', None, (0, 0, 0)), ('head', 'root', (0, 0, K.neck)), ('jaw', 'head', (0, K.jaw[1], K.jaw[0]))]; e, r = K.eye[0], K.eye[1]; b += [('lidL', 'head', tuple(e)), ('lidR', 'head', (-e[0], e[1], e[2]))]
    for i in range(K.tails): b.append((f't{i + 1}', 'root' if i == 0 else f't{i}', (0, 0, K.spine[i])))
    for s, n in ((1, 'L'), (-1, 'R')): b.append(('pec' + n, K.__dict__.get('pecbone', 'root'), (s * K.pec[0][0], K.pec[0][1], K.pec[0][2])))
    return b + (K.bones(K) if K.bones else [])


def spine(K, sk, soft=0.10):
    J = [f't{i}' for i in range(K.tails, 0, -1)] + ['root', 'head']; X = list(K.spine[:K.tails])[::-1] + [K.neck]
    def w(P):
        z = np.asarray(P).reshape(-1, 3)[:, 2]; e = np.eye(len(sk.names)); o = np.outer(np.ones(len(z)), e[sk.index[J[0]]])
        for j, x in zip(J[1:], X): t = ss(x - soft * K.long, x + soft * K.long, z)[:, None]; o = o * (1 - t) + t * e[sk.index[j]]
        return o
    return w


def build(K, lod):
    sk = Rig(bones(K)); w = Foe(K.name, sk, lod, K.atlas); w.K = K; k = w.k; T = lambda d, m: k(int(d * K.tris), int(m * K.tris)); X = w.X = spine(K, sk); up, lo = split(K); w.blob('skin', up, X, T(900, 500), K.h, tex=1.3, mark=K.mark, sym=True); w.blob('jaw', lo, 'jaw', T(300, 170), K.h * 0.8, tex=1.1, mark=K.mark)
    e, r, L = K.eye
    for s, n in ((1, 'L'), (-1, 'R')):
        c = A(s * e[0], e[1], e[2]); face.eye(w, n, s, c, r, (s * L[0], L[1], L[2]), 'head', 'lid' + n, R=(7, 5), C=(11, 8)); a, b_, tips = K.pec; m = A(s, 1, 1); q = fin([A(*a) * m, A(*b_) * m], [A(*t) * m for t in tips], R=k(5, 4), sub=2, dip=K.__dict__.get('dip', 0.16), bow=A(0, 0.02, 0) * K.long); w.grid('pec' + n, q, w.bone(q.P, 'pec' + n), 'pec', K.__dict__.get('pectex', (90, 80)), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.12, 0, 0))
    for name, (root, tips, R, tex) in K.fins.items(): q = fin([A(0, *p) for p in root], [A(0, *t) if len(t) == 2 else A(*t) for t in tips], R=k(R, max(3, R - 2)), sub=2, dip=K.__dict__.get('dip', 0.16)); w.grid(name, q, X(q.P), size=tex, ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.12, 0, 0))
    teeth(K, w, k)
    if K.extra: K.extra(w, k)
    w.build(K.square); return w


def edge(b): b.lay(INK, np.maximum(ss(0.945, 0.98, b.v), ss(0.975, 0.992, np.abs(b.u * 2 - 1))))


def paint(w, ao, size=2048):
    """back, back2 (over it), belly, belly2, fin, fin2, tip; `pattern(b, P, N, n)` draws on the sides (n: height, -1 belly .. 1 back)"""
    K = w.K; c = Paint(w, size)
    for part in ('skin', 'jaw'):
        b = c.on(part); P, N = c.field_of(b, part); x, y, z = P.T; W, H, Y = K.at(z); n = (y - Y) / H; b.fill(K.back); b.lay(K.back2, ss(0.50, 0.72, n)); b.lay(K.belly, ss(K.line + 0.03, K.line - 0.03, n + 0.05 * np.sin(z * 14 / K.long))); b.lay(K.belly2, ss(-0.62, -0.80, n))
        if K.pattern: K.pattern(b, P, N, n)
        m = K.cut(z); ahead = z > K.jaw[0] - 0.01; flat = ((N[:, 1] < -0.75) if part == 'skin' else (N[:, 1] > 0.75)) & ahead & (np.abs(y - m) < 0.02 * K.long + 0.01); q = np.sqrt((x / W) ** 2 + ((m - Y) / H) ** 2); b.lay(K.gum, flat * 1.0); b.lay(K.throat, flat * ss(0.74, 0.66, q)); t = ahead & False & ((((y < m - 0.006) & (z > K.jaw[0] + 0.30 * (m - y) + 0.02 * K.long))) if part == 'skin' else (y > m + 0.006)); b.lay(0xFFFFFF, t * 1.0); b.lay(0xD8C8F0, t * (N[:, 1] < -0.3) * 0.7)
        if part == 'skin': b.lay(INK, (1 - ss(0.004, 0.009, np.abs(y - m - 0.004))) * ahead * (np.abs(N[:, 1]) < 0.8)); gx = K.jaw[0] - 0.02 * K.long; [b.lay(K.back2, (1 - ss(0.006, 0.013, np.abs(z - gx + d * K.long + 0.10 * K.long * n * n))) * (np.abs(n) < 0.42) * 0.9) for d in K.__dict__.get('gills', (0.10, 0.14))]
        b.done()
    for nm in list(K.fins) + ['pec']:
        b = c.on(nm); u, v = b.u, b.v; r = {**{q: len(K.fins[q][1]) - 1 for q in K.fins}, 'pec': len(K.pec[2]) - 1}[nm]; f = np.abs(((u * r + 0.5) % 1) - 0.5) * 2; b.fill(K.fin); b.lay(K.fin2, ss(0.4, 0.0, v)); b.lay(K.tip, ss(0.62, 0.68, v - 0.05 * f)); b.lay(K.fin2, ss(0.88, 0.96, f) * ss(1, 0.8, v) * 0.8); edge(b); b.done()
    if K.teeth: b = c.on('tooth'); b.fill(0xFFFFF4); b.lay(0xE8C8E8, ss(0.35, 0.05, b.v)); b.done()
    if K.dress: K.dress(c, w)
    face.paint_eyes(c, w, K.iris, back=K.back, lidc=K.__dict__.get('lidc', K.back), lid2=K.back2, **K.eyeopt); return face.shade(c, ao, K.dusk, 0.5)


# ---- the controls -------------------------------------------------------------------------------------
def rigger(K):
    n = K.tails; S = K.long
    def rig(c, t):
        g = lambda k: c.get(k, 0.0); b = lambda i: g('beat') * math.sin(6.283 * (g('wag') - i * 0.17)); o = {'at': (g('x') * S, g('y') * S, g('z') * S), 'root': (g('pitch'), g('yaw') + b(-1) * 0.25, g('roll'))}
        o['head'] = (g('head'), g('headY') - g('curl') * 0.6 - b(-1.2) * 0.55, g('headR')); o['jaw'] = (g('jaw'), 0, 0)
        for i in range(1, n + 1): o[f't{i}'] = (g('tail') / n, g('curl') * (1.2 / n) + g('ring') / n + g('ess') * (1 if i <= n / 2 else -1.6) + b(i) * (0.35 + 0.65 * i / n), 0)
        for s, m in ((1, 'L'), (-1, 'R')): v = lambda q: g(q) + g(q + m); o['pec' + m] = about((0, 0, 1), s * (v('pec') + g('flap') * math.sin(6.283 * g('wag') * 1.0 + 0.6))) @ about((0, 1, 0), s * v('pecS'))
        face.lids(o, g, about)
        if K.more: K.more(o, g, t)
        return o
    return rig


K_ = lambda b, **k: dict(b, **k)
CALM = dict(beat=15, flap=10, lid=10, cross=14); G = dict(beat=17, flap=12, lid=6, cross=30, jaw=14, head=-4, pec=10)
DOWN = dict(roll=150, beat=5, jaw=34, head=12, lid=40, lidR=-30, cross=-18, y=0.04, pec=40, tail=20)
FLOP = dict(roll=84, beat=0, jaw=26, lid=-20, cross=-26, pec=30, y=-0.05)


def flinch(n, **k): return Clip('flinch' + n, 0.40, [(0, {q: 0 for q in k}), (0.06, k), (0.17, {q: v * -0.25 for q, v in k.items()}), (0.40, {q: 0 for q in k})], add=True, loose=0.7)


def common(beat=0.6, calm=CALM, guard=G, down=DOWN):
    b = beat
    return [
        Clip('idle', 4 * b, [(0, calm), (2 * b, dict(jaw=8, headR=4))], loop=True, base=calm, wave=lambda t: dict(wag=t / (2 * b), y=0.02 * sin(t, 4 * b), lid=70 * max(0, 1 - abs(t - 2.8 * b) / 0.08))),
        Clip('guard', 2 * b, [(0, guard)], loop=True, base=guard, wave=lambda t: dict(wag=t / b, jaw=7 * sin(t, b), y=0.012 * sin(t, 2 * b))),
        Clip('move', 2 * b, [(0, K_(calm, beat=22, cross=24, jaw=6, pec=-10))], loop=True, base=K_(calm, beat=22, cross=24, jaw=6, pec=-10), wave=lambda t: dict(wag=t / b)),
        # belly up, stunned, turning slowly
        Clip('stagger', 1.8, [(0, down)], loop=True, base=down, wave=lambda t: dict(wag=t / 0.9, roll=14 * sin(t, 1.8), pitch=9 * sin(t, 1.8, 0.25), jaw=8 * sin(t, 0.9), pecL=20 * sin(t, 0.45), pecR=20 * sin(t, 0.6))),
        Clip('fall', 0.55, [(0, guard), (0.06, dict(z=-0.12, curl=60, pitch=-30, jaw=60, lid=-30, beat=0)), (0.22, dict(z=-0.18, curl=-30, roll=100, pitch=10)), (0.55, K_(down, z=-0.16, curl=0))], base=guard),
        # stranded: it slaps itself about on its side
        Clip('sp_flop', 0.7, [(0, FLOP)], loop=True, base=FLOP, wave=lambda t: dict(tail=46 * sin(t, 0.35), head=-22 * sin(t, 0.35), y=0.05 + 0.10 * abs(sin(t, 0.7)), jaw=20 * sin(t, 0.35, 0.2), pecL=30 * sin(t, 0.175), roll=8 * sin(t, 0.7))),
        Clip('sp_hopback', 0.5, [(0, K_(guard, pitch=-24, curl=30))], loop=True, base=K_(guard, pitch=-24, curl=30), wave=lambda t: dict(wag=t / 0.25, beat=20)),
        Clip('death', 1.3, [(0, guard), (0.08, dict(curl=60, jaw=60, lid=-30, pitch=-26, beat=0)), (0.28, dict(curl=-36, roll=70)), (0.6, dict(roll=176, curl=8, jaw=40, lid=80, pec=40)), (1.3, dict(roll=184, tail=26, jaw=34, lid=92, pec=54, curl=0))], base=guard),
        flinch('F', z=-0.10, curl=26, jaw=26, lid=60, head=-20, pec=40), flinch('B', z=0.10, tail=30, head=16, lid=50, pec=40), flinch('L', x=-0.08, curl=-44, roll=20, lid=60, pecL=50), flinch('R', x=0.08, curl=44, roll=-20, lid=60, pecR=50),
    ]


def breach(wind, act, rec, guard=G):
    """out of the water at someone on the shore: it stands on its tail in the shallows, bent like a spring; then a high arc, mouth first"""
    w, h = wind, wind + act
    return Clip('atk_breach', h + rec, [(0, guard), (0.35 * w, dict(pitch=-50, y=-0.10, curl=50, jaw=30, pec=50, lid=-10)), (0.92 * w, dict(pitch=-74, y=-0.16, curl=84, jaw=44, pec=70)), (w, dict(y=-0.18)), (w + 0.12 * act, dict(pitch=-46, curl=0, y=0, jaw=70, pec=10)), (w + 0.5 * act, dict(pitch=0, tail=-20)), (w + 0.92 * act, dict(pitch=44, tail=0, jaw=74)), (h, dict(jaw=-4)), (h + 0.3 * rec, dict(pitch=10, roll=50)), (h + rec, K_(FLOP, z=0, curl=0))], base=guard, marks=(w, h), wave=lambda t: dict(wag=t / 0.12, beat=6 if t < w else 10, roll=3 * sin(t, 0.08) if 0.4 * w < t < w else 0))


SPR = []
