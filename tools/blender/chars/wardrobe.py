"""wardrobe.py: what the villagers wear (V3, lane hero): every hat, head of hair, garment and thing carried as one method,
so that a person is a list of them and a page of numbers (villagers.py, deepfolk.py, fighters.py, sailors.py).

Places are in the drawing's space (rig.py DRAFT_BODY: chin 1.424, shoulders 1.262, waist 0.971, crotch 0.80, knee 0.468);
Figure.fit carries them to whoever wears them. Parts are named so that `fit` knows whose they are: `hat`, `lock`, `cap`,
`beard`, `nose`, `tuft` go with the head, `slv`, `cuff`, `band`, `bangle` with the arm, `hem`, `sole`, `sandal` with the leg.
"""
import math

import numpy as np

import hero_sculpt as H
from cast import Figure, Fitch, Nana, Pip
from hero_sculpt import CLOTH, GOLD, HAIR, HC, SKIN, hp, rbox, rx, ry, rz, torso_at, torso_r, torso_w
from mesh import Piece, TAU, V, around, chain, solid, ss, tube, unit
from pirates import Crew, Cutthroat, Deckhand
from rig import DRAFT_BODY as D

LIT = (0, 1, 0, 1)
HAIRS = [('hairF', 'head', hp(-8, 50, 1.10), 'head'), ('hairT', 'head', hp(40, 72, 1.05), 'head'), ('hairL', 'head', hp(88, 10, 1.10), 'head'), ('hairR', 'head', hp(-88, 10, 1.10), 'head'), ('hairB', 'head', hp(175, 0, 1.10), 'head')]
MANE = [('mane1', 'head', V(0, 1.470, -0.128), 'head'), ('mane2', 'mane1', V(0, 1.300, -0.142), 'head')]
SCARF = [('scarfA1', 'chest', V(-0.012, 1.200, 0.112), 'x'), ('scarfB1', 'chest', V(0.012, 1.200, 0.112), 'x')]
SACK = ('pouch', 'hips', V(0.150, 0.985, 0.030), 'x')
_K = hp(172, -16, 1.17)
RIBBON = [('ribbonA1', 'head', _K + V(0.045, -0.020, -0.034), 'head'), ('ribbonA2', 'ribbonA1', _K + V(0.120, -0.080, -0.056), 'head'), ('ribbonB1', 'head', _K + V(0.012, -0.056, -0.030), 'head'), ('ribbonB2', 'ribbonB1', _K + V(0.030, -0.136, -0.040), 'head')]
SASH = [('ropeA1', 'hips', V(-0.094, 0.930, 0.092), 'trunk'), ('ropeA2', 'ropeA1', V(-0.104, 0.800, 0.112), 'trunk'), ('ropeB1', 'hips', V(-0.122, 0.930, 0.066), 'trunk'), ('ropeB2', 'ropeB1', V(-0.140, 0.840, 0.074), 'trunk')]


class Wardrobe(Crew):
    GOWN = False                                     # a skirt: what lies over it moves with it
    # the front of what is worn below the waist, for an apron to lie on: y, half width, how far forward
    LAP = [(0.40, 0.205, 0.150), (0.55, 0.186, 0.142), (0.70, 0.168, 0.133), (0.80, 0.157, 0.125), (0.90, 0.143, 0.114), (0.975, 0.131, 0.105)]
    CHEEK = 0.0                                      # fuller cheeks and a softer chin
    BUST = 0.0                                       # a woman's chest under loose cloth (m)
    BELLY = 0.0                                      # a belly pushes the front out (m)
    PONY = []; K = _K; BOW = 1.0
    LOW = 1.0                                        # a shoe: how much of a boot's height over the instep is left
    SKIRT = 1.0                                      # a coat cut short: how much of its skirts is left
    hoop = Fitch.hoop

    def fit(self, P, name, arm=None):
        P = np.asarray(P, float)
        if name in ('bootL', 'bootR') and self.LOW < 1: P = P * V(1, 1, 1); k = P[..., 1] > 0.066; P[..., 1] = np.where(k, 0.066 + (P[..., 1] - 0.066) * self.LOW, P[..., 1])
        if name.startswith('coat') and self.SKIRT < 1: t = np.clip((0.985 - P[..., 1]) / 0.5, 0, 1); f = 1 - 0.20 * t * (1 - self.SKIRT) / 0.6; P = np.stack([P[..., 0] * f, 0.985 - (0.985 - P[..., 1]) * self.SKIRT, P[..., 2] * f], -1)
        q = super().fit(P, name, arm); x, y, z = P[..., 0], P[..., 1], P[..., 2]
        if name == 'head' and self.CHEEK:
            c = self.CHEEK; ax = np.abs(x); f = ss(-0.02, 0.06, z); k = np.exp(-((y - 1.476) / 0.032) ** 2); q[..., 0] *= 1 + 0.150 * c * k; q[..., 2] += 0.006 * c * f * k * ss(0.01, 0.04, ax); q[..., 0] *= 1 + 0.35 * c * np.exp(-((y - 1.432) / 0.014) ** 2) * ss(0.0, 0.02, ax)
        if self.BUST and name in ('shirt', 'neck', 'bib', 'necklace', 'sling'):
            a = (1 - arm) if arm is not None else 1.0; r = np.hypot((np.abs(x) - 0.052) / 0.052, (y - 1.176) / 0.050); q[..., 2] += self.BUST * np.exp(-r * r) * (z > 0) * a
        if self.BELLY and (name in ('shirt', 'bib', 'trousers', 'buckle', 'tongue', 'dress', 'tails', 'sling') or name.startswith(('belt', 'apron', 'sash', 'knot', 'coat'))):
            a = (1 - arm) if arm is not None else 1.0; q[..., 2] += self.BELLY * np.exp(-((y - 1.030) / 0.095) ** 2) * ss(0.0, 0.07, z) * a
        return q

    def skirt_w(self, P): return Figure.skirt_w(self, P) if self.GOWN else Crew.skirt_w(self, P)

    # ================================================================================================= the head
    SCALP = [(-180, -30), (-150, -28), (-118, -16), (-96, 4), (-76, 12), (-52, 28), (0, 38), (52, 28), (76, 12), (96, 4), (118, -16), (150, -28), (180, -30)]
    def under(self, bulk=1.05, low=None): self.cap(low or self.SCALP, ((0, bulk - 0.03), (0.35, bulk), (0.75, bulk), (0.93, 1.04), (1, 0.96)))
    def stubble(self):
        """a head shaved last week: the hair is a skin of its own, half a millimetre deep"""
        self.cap([(-180, -30), (-150, -28), (-122, -14), (-104, -2), (-96, 14), (-80, 24), (-62, 36), (-40, 44), (0, 43), (40, 44), (62, 36), (80, 24), (96, 14), (104, -2), (122, -14), (150, -28), (180, -30)], ((0, 1.006), (0.9, 1.006), (1, 0.985))); self.b.ink[-1] = ss(0.05, 0.40, self.b.uv[-1][:, 1])

    def big_nose(self, long=1.0, wide=1.0, hook=0.0):
        """an old man's, a sailor's, a baker's: `long` out from the face, `wide` at its foot"""
        z = lambda q: 0.088 + (q - 0.088) * long; p = tube([V(0, 1.540, 0.087), V(0, 1.524, z(0.103)), V(0, 1.508, z(0.115)), V(0, 1.4925 - hook, z(0.1215)), V(0, 1.482 - hook, z(0.114)), V(0, 1.482, 0.092)], np.array([0.0058, 0.0082, 0.0104, 0.0138, 0.0140, 0.0095]) * wide, [0.0055, 0.0086, 0.0090, 0.0084, 0.0064, 0.0038], C=self.r(7, 10), up=(0, 0, 1), R=self.r(7, 11), n=2.1); self.b.grid('nose', p, solid(self.sk, p.P, 'head'), 'nose', SKIN, group=70, ink=0.5)

    def locks(self, L, name='lock', **k):
        """locks of hair, each (places round the head, half width, thickness over width, bone)"""
        base = dict(wide=0.30, sharp=1.25, k0=0.45, rows=self.r(7, 11)); base.update(k)
        two = base.pop('chart', None); m = len(self.b.parts)
        for pts, w, t, b in L: self.lock(pts, w, w * t, b if b in self.sk.index else 'head', name=name, **base)
        if two: self.b.parts[m:] = [(n, two) for n, _ in self.b.parts[m:]]      # hair of another colour: the locks share their strips of the atlas

    def nape(self, r=1.25, low=-34, w=0.044, flick=0.10, azs=(118, 138, 158, 180, -158, -138, -118)):
        """short hair over the back of the head, its ends turned out"""
        self.locks([([(a, 34, 1.00), (a, 10, r * 0.96), (a + 1, low * 0.45, r), (a + 3, low, r - 0.02), (a + 5, low - 8, r + flick)], w, 0.5, 'hairB') for a in azs], wide=0.45, sharp=1.9, k0=0.7)
        self.locks([([(a, 78, 1.06), (a, 56, r * 1.02), (a, 32, r * 1.02), (a, 8, r * 0.96)], w * 1.25, 0.42, 'hairT') for a in (95, 135, 180, -135, -95)], wide=0.5, sharp=2.4, k0=0.9)

    def cloud(self, low=8, size=1.0, over=1.0, seed=4, n=1.0, w=0.040, skip=None):
        """a cloud of loose curls: clumps that leave the head, come down and hook up at the end, in three rings"""
        self.under(1.16); r = np.random.default_rng(seed); L = []
        def curl(a, e, d, w_, s, bone): k = size; (skip and skip(a, e)) or L.append(([(a, e, 1.02), (a + 7 * s, e - 7 * d, 1.0 + 0.28 * k), (a + 11 * s, e - 19 * d, 1.0 + 0.40 * k), (a + 3 * s, e - 30 * d, 1.0 + 0.40 * k), (a - 7 * s, e - 36 * d, 1.0 + 0.50 * k), (a - 9 * s, e - 35 * d, 1.0 + 0.74 * k)], w_, 0.60, bone))
        for a in np.linspace(-168, 180, int(12 * n)): b = 'hairL' if 40 < a < 130 else 'hairR' if -130 < a < -40 else 'hairB'; f = abs(a) < 62; curl(a, 34 if f else 14, 0.72 if f else 1.15, w * r.uniform(0.9, 1.12), 1 if r.random() < 0.5 else -1, 'hairF' if f else b)
        for a in np.linspace(-150, 170, int(9 * n)): curl(a, 56, 0.9, w * 1.12 * r.uniform(0.9, 1.1), 1 if r.random() < 0.5 else -1, 'hairT')
        for a in np.linspace(-120, 160, int(5 * n)): curl(a + 10, 80, 0.8, w * 1.15, 1 if a > 0 else -1, 'hairT')
        for s, S in ((1, 'hairL'), (-1, 'hairR')):
            for a, e in ((76, low + 6), (92, low - 6), (112, low - 14), (134, low - 20)): curl(s * a, e, 1.05, w * 0.9, s, S)
        self.locks(L, wide=0.36, sharp=1.35, k0=0.4, rows=self.r(6, 11))

    def framed(self, wide=0.024, two=None):
        """what frames a face from under a brim: a sweep each side, and a longer one behind it"""
        k = dict(wide=0.35, sharp=1.35, k0=0.35, rows=self.r(8, 13))
        for s, S in ((1, 'hairL'), (-1, 'hairR')): self.locks([([(s * 4 + 4, 44, 1.03), (s * 24 + 2, 36, 1.19), (s * 44, 18, 1.22), (s * 54, -6, 1.24), (s * 58, -30, 1.34), (s * 66, -46, 1.62), (s * 78, -54, 2.02)], wide, 0.5, S)], chart=two if s > 0 else None, **k); self.locks([([(s * 26, 44, 1.02), (s * 44, 34, 1.20), (s * 60, 12, 1.24), (s * 66, -14, 1.27), (s * 66, -36, 1.46), (s * 72, -50, 1.86)], wide * 1.15, 0.5, S)], **k)

    def short(self, w=0.036, flick=0.0, low=0, back=True, n=(72, 96, 120, 144), chart=None):
        """what shows of short hair under a hat or a cloth: over the ears and round the nape; `flick` turns the ends out"""
        for s, S in ((1, 'hairL'), (-1, 'hairR')): self.locks([([(s * a, 24, 1.00), (s * (a + 3), 0 - low, 1.19), (s * (a + 6), -21 - low, 1.24 + flick * 0.3), (s * (a + 13), -27 - low, 1.40 + flick), (s * (a + 17), -23 - low, 1.46 + flick * 1.4)], w, 0.5, S) for a in n], chart=chart)
        if back: self.locks([([(a, 5, 1.00), (a + 3, -14 - low, 1.18), (a + 6, -30 - low, 1.22 + flick * 0.3), (a + 10, -37 - low, 1.36 + flick), (a + 12, -34 - low, 1.42 + flick * 1.4)], w * 1.1, 0.5, 'hairB') for a in (164, -176, -156)], chart=chart)

    def mane(self, y1=1.130, n=5, w=0.046, spread=1.0, z=0.0, wave_=0.0, hat=False):
        """long hair down the back, on two springs: strands side by side, each its own length"""
        sk, b = self.sk, self.b
        for i in range(n):
            k = (i - (n - 1) / 2) / ((n - 1) / 2) if n > 1 else 0.0; q = k * k; e = y1 + 0.050 * q + 0.016 * (i % 2); f = 0.034 * q; sx = spread; wv = wave_ * (1 if i % 2 else -1)
            path = [V(0.050 * k, 1.620, -0.060) if hat else V(0.050 * k, 1.690 - 0.03 * q, -0.052), V(0.084 * k, 1.578 if hat else 1.612, (-0.112 if hat else -0.122) + f), V(0.100 * k * sx, 1.500, -0.136 + f - z), V(0.104 * k * sx + wv, 1.400, -0.128 + f - z), V(0.108 * k * sx - wv, (1.400 + e) / 2 + 0.02, -0.134 + f * 0.8 - z), V(0.100 * k * sx + wv, e + 0.045, -0.140 + f * 0.8 - z), V(0.086 * k * sx, e - 0.020, -0.128 + f * 0.8 - z)]
            p = tube(path, np.array([0.30, 0.95, 1.0, 1.02, 1.0, 0.80, 0.03]) * w, np.array([0.30, 0.62, 0.60, 0.56, 0.52, 0.42, 0.03]) * w, C=self.r(6, 8), up=(1, 0, 0.0), R=self.r(9, 15), n=1.8); b.grid(f'lock{60 + i}', p, chain(sk, p.P, ['head', 'mane1', 'mane2'], 0.05), 'hair', HAIR, group=160 + i, u=(i % 6 / 6 + 0.004, (i % 6 + 1) / 6 - 0.004))

    def plait(self, path, w, bones, name='pony', tie=True, braid=True):
        """a braid along a path (places as worn): fat and thin by turns"""
        R = self.r(15, 33); n = len(path) * 1.6; t = np.linspace(0, 1, R); r = np.interp(t, [0, 0.12, 0.8, 0.9, 1.0], [0.7, 1.0, 0.86, 0.7, 0.12] if braid else [0.62, 1.0, 0.86, 0.62, 0.05]) * w * ((0.80 + 0.26 * np.abs(np.sin(t * math.pi * n))) if braid else 1.0); p = tube([V(*q) for q in path], r, r * 0.82, C=self.r(6, 8), up=(1, 0, 0.2), n=2.0, t=t); self.b.grid(name + '0', p, chain(self.sk, p.P, bones, 0.04), 'pony', HAIR, group=95)
        if tie: o, d = V(*path[-2]), unit(V(*path[-1]) - V(*path[-3])); g = self.ring(o, d, [(-0.012, w * 0.45), (-0.010, w * 0.86), (0.010, w * 0.86), (0.012, w * 0.45)], self.r(7, 10)); self.b.grid('tie', g, solid(self.sk, g.P, bones[-1]), 'gold', GOLD, group=96, v=(0.6, 0.8))

    def crest(self, h=1.0, n=7, w=0.030, lean=12, a0=62, a1=-168):
        """a stiff crest from the brow to the nape: blades side by side along the middle of the head"""
        L = []
        for i in range(n):
            t = i / (n - 1); e = 46 + t * 178; a, el = (0, e) if e <= 90 else (180, 180 - e); hh = h * (0.42 + 0.58 * math.sin(math.pi * (0.18 + 0.66 * t))); el2 = el + (lean if a == 0 else -lean) * 0.8
            for s in (1, -1): L.append(([(a + s * 5 * (1 if a == 0 else -1), el - 2, 1.00), (a + s * 3, el, 1.0 + 0.25 * hh), (a, el2, 1.0 + 0.48 * hh), (a, el2 + (lean if a == 0 else -lean) * 0.6, 1.0 + 0.72 * hh)], w * (0.9 + 0.3 * math.sin(math.pi * t)), 0.62, 'hairT'))
        self.locks(L, wide=0.40, sharp=1.35, k0=0.6, rows=self.r(5, 8))

    def whiskers(self, long=1.0, w=0.034, sides=True, n=1.0, curl=0.0, round_=0.0, grey=0):
        """a full beard: `long` 0.4 is a week's, 1 is Fitch's, 2 is down to the belt"""
        k = dict(rows=self.r(6, 9), wide=0.42, sharp=1.5, k0=0.35)
        for a, r2 in ((-84, 1.26), (84, 1.26), (-66, 1.42), (66, 1.42), (-46, 1.60), (46, 1.60), (-27, 1.80), (27, 1.80), (-9, 1.96), (10, 1.90)):
            if not sides and abs(a) > 60: continue
            r2 += (1.62 - r2) * round_ * (abs(a) < 70)
            r2 = 1.0 + (r2 - 1.0) * long if long < 1.2 else 1.0 + (r2 - 1.0) * (1.2 + (long - 1.2) * (1 - abs(a) / 95)); e0 = float(np.interp(abs(a), [0, 26, 46, 66, 84], [-50, -47, -38, -22, -4])); e2 = float(np.interp(abs(a), [0, 40, 84], [-60, -58, -46])); lo = -min(1.0, max(0.0, long - 1.2)) * 8
            self.lock([(a, e0, 0.98), (a * 0.99, e0 - 3, 1.0 + 0.16 * min(1, long)), (a * 0.94, (e0 + e2) / 2 - 1, 1 + (r2 - 1) * 0.48), (a * (0.84 + curl), e2 + lo, 1 + (r2 - 1) * 0.80), (a * (0.70 + 0.16 * round_), e2 - 1 + lo + 4 * round_, r2)], w, w * 0.72, 'beard' if 'beard' in self.sk.index else 'jaw', name='beard', **k)
            if abs(a) < grey: self.b.parts[-1] = (self.b.parts[-1][0], 'hair2')

    def tache(self, reach=50, drop=-58, w=0.020, up=0.0, end=1.28, lift=0.0):
        for s in (1, -1): self.lock([(s * 0, -36 + lift, 1.00), (s * 12, -39 + lift, 1.150), (s * reach * 0.56, -43 + lift + up * 0.3, 1.20), (s * reach * 0.84, drop * 0.86 + up * 0.7, 1.22), (s * reach, drop + up, end)], w, w * 0.85, 'jaw', name='tash', rows=self.r(6, 9), wide=0.35, sharp=1.8, k0=0.9)

    # ================================================================================================= on the head
    def straw(self, R=0.235, tilt=14, o=V(0, 1.600, -0.012), tall=1.0, turn=0, sag=0.008, seed=3, ribbon=True, tails=0, rag=0.0):
        """a plaited hat: a wide brim that is not quite level, a round crown, a ribbon"""
        sk, b = self.sk, self.b; C = self.r(18, 32); M = rz(turn) @ rx(-tilt); th = np.arange(C) / C * TAU; W = lambda P: solid(sk, P, 'head'); torn = 1 + rag * np.random.default_rng(seed).uniform(-1.0, 0.5, C)
        def ringed(rows): return np.array([[o + M @ V(r * f * math.sin(t), y * (tall if y > 0.012 else 1) + sag * math.sin(2 * t + seed) * float(ss(0.12, R, r)), r * f * 1.08 * math.cos(t)) for t, f in zip(th, torn if r > R * 0.9 else np.ones(C))] for r, y in rows])
        rows = [(0.100, -0.006), (R * 0.62, -0.010), (R * 0.97, -0.028), (R, -0.021), (R * 0.97, -0.014), (R * 0.62, 0.002), (0.118, 0.009), (0.112, 0.050), (0.101, 0.082), (0.066, 0.100), (0.001, 0.105)]; vs = [0, 0.20, 0.40, 0.42, 0.44, 0.62, 0.70, 0.79, 0.87, 0.94, 1.0]
        for i, (n, _) in enumerate(b.parts):                               # hair gives way to a hat: under the brim, or inside the crown
            if n.startswith(('lock', 'scalp')):
                q = (b.pos[i] - o) @ M; r = np.hypot(q[:, 0], q[:, 2] / 1.08); up = q[:, 1] > -0.016; q[:, 1] = np.where(up & (r > 0.100), -0.016, q[:, 1]); k = np.where(up & (r <= 0.100) & (r > 0.088), 0.088 / np.maximum(r, 1e-6), 1.0); q[:, 0] *= k; q[:, 2] *= k; q[:, 1] = np.minimum(q[:, 1], 0.070); b.pos[i] = o + q @ M.T
        P = ringed(rows); b.grid('hat0', Piece(P), W(P), 'straw', CLOTH, group=120, vs=vs)
        if ribbon: P = ringed([(0.112, 0.010), (0.1195, 0.012), (0.1155, 0.036), (0.108, 0.037)]); b.grid('hat1', Piece(P), W(P), 'ribbon', CLOTH, group=121, v=(0, 0.1))
        if tails:
            k = o + M @ V(0, 0.020, -0.130); q = rbox(k, (0.020, 0.018, 0.014), M, 2.4, 8, 0.7, 'low'); b.grid('hat2', q, W(q.P), 'ribbon', CLOTH, group=122, v=(0, 0.1))
            for i, (dx, l, bn) in enumerate(((0.05, 1.0, 'A'), (-0.02, 0.85, 'B'))): self.strip(f'hat{3 + i}', [k, k + V(dx * 0.8, -0.050, -0.030) * l, k + V(dx * 1.6, -0.130, -0.034) * l, k + V(dx * 2.0, -0.205, -0.030) * l], [0.010, 0.028, 0.034, 0.004], ['head', f'ribbon{bn}1', f'ribbon{bn}2'], 'ribbon', 123 + i, up=(-0.2, 0.4, 0.9), v=(0.12 + 0.44 * i, 0.54 + 0.44 * i))

    def headscarf(self, front=33, slack=0.0, tails=True, bow=False, bulk=1.09):
        """a square of cloth tied over the hair; `slack` lets the back of it hang full, `bow` ties it on top"""
        C = self.r(16, 26); az = np.arange(C) / C * 360 - 180; lo = np.interp(np.abs(az), [0, 40, 75, 100, 130, 180], [front, front - 3, front - 14, front - 25, front - 39, front - 49]); rows = [(0.00, 1.02), (0.01, bulk - 0.015), (0.10, bulk), (0.26, bulk), (0.46, bulk - 0.01), (0.68, bulk - 0.02), (0.88, bulk - 0.03), (0.995, bulk - 0.03)]; rows = rows if self.hi else [rows[k] for k in (0, 1, 3, 4, 5, 7)]; back = np.clip(-np.cos(np.radians(az)), 0, 1)
        P = np.array([[hp(a, l + (90 - l) * t, r + 0.012 * math.sin(math.radians(a * 5)) * (0.05 < t < 0.6) + slack * bk * math.sin(math.pi * min(1, t * 1.15))) for a, l, bk in zip(az, lo, back)] for t, r in rows]); self.b.grid('cap', Piece(P, flip=True), solid(self.sk, P, 'head'), 'bandana', CLOTH, group=71)
        K = self.K if not bow else hp(6, 66, bulk + 0.05); k = rbox(K, (0.0180, 0.0165, 0.0135) if not bow else (0.022, 0.018, 0.020), ry(-8), 2.4, self.r(8, 10), 0.7, 'low'); self.b.grid('cap1', k, solid(self.sk, k.P, 'head'), 'ribbon', CLOTH, group=72, v=(0, 0.1))
        if bow:
            for i, (dx, dy, l) in enumerate(((1, 0.42, 1.0), (-1, 0.50, 1.1), (0.15, 1.0, 0.95))): d = V(dx, dy, 0.06); self.strip(f'cap{2 + i}', [K, K + d * 0.034 * l, K + d * 0.082 * l, K + d * 0.128 * l + V(0, -0.012 * abs(dx), 0)], [0.009, 0.026, 0.024, 0.002], ['hairT' if 'hairT' in self.sk.index else 'head'], 'ribbon', 73 + i, up=(0, 0.1, 1), th=0.007, v=(0.12 + 0.28 * i, 0.38 + 0.28 * i))
        elif tails:
            self.strip('cap2', [K, K + V(0.045, -0.014, -0.034), K + V(0.098, -0.050, -0.052), K + V(0.150, -0.112, -0.056)], [0.008, 0.026, 0.032, 0.003], ['head', 'ribbonA1', 'ribbonA2'], 'ribbon', 73, up=(-0.2, 0.7, 0.9), v=(0.12, 0.54)); self.strip('cap3', [K, K + V(0.012, -0.046, -0.028), K + V(0.030, -0.112, -0.040), K + V(0.026, -0.190, -0.036)], [0.008, 0.023, 0.027, 0.003], ['head', 'ribbonB1', 'ribbonB2'], 'ribbon', 74, up=(0.5, 0.1, 0.9), v=(0.56, 0.98))

    def headband(self, e=30, r=1.16, h=0.020, chart='bandana', dip=16):
        """a band of cloth round the head under the hair"""
        C = self.r(16, 26); az = np.arange(C) / C * 360 - 180; G = np.array([[hp(a, e - dip * (1 - math.cos(math.radians(a))) / 2, 1) + unit(hp(a, 20, 1) - HC) * (r - 1) * 0.115 * q + V(0, dy, 0) for a in az] for q, dy in ((0.2, -h), (1.0, -h), (1.12, 0), (1.0, h), (0.2, h))]); self.b.grid('cap', Piece(G, flip=True), solid(self.sk, G, 'head'), chart, CLOTH, group=71)

    def goggles(self, c=V(0, 1.640, 0.112), gap=0.036, r=0.027, tilt=-34, chart='glass'):
        """two round glasses pushed up out of the way"""
        sk, b = self.sk, self.b; M = rx(tilt); W = lambda P: solid(sk, P, 'head'); C = self.r(9, 16); th = np.arange(C) / C * TAU
        for s, S in ((1, 'L'), (-1, 'R')):
            o = c + V(s * gap, 0, -0.012); R = M @ ry(s * 16); turn = lambda prof: np.array([[o + R @ V(q * math.sin(t), q * math.cos(t), z) for t in th] for q, z in prof]); P = turn([(r * 1.05, -0.020), (r * 1.16, -0.004), (r * 1.10, 0.010), (r * 0.86, 0.012), (r * 0.80, 0.004)]); p = Piece(P, flip=True); b.grid('hat8' + S, p, W(P), 'gold', GOLD, group=126 + (s > 0), v=(0, 0.3)); P = turn([(r * 0.84, 0.005), (r * 0.5, 0.010), (0.0005, 0.012)]); b.grid('hat9' + S, Piece(P, flip=True), W(P), chart, (0, 0, 0, 1), group=128 + (s > 0), ink=0.0)
        p = tube([c + V(-0.012, 0, -0.006), c + V(0, 0.002, 0.0), c + V(0.012, 0, -0.006)], 0.0052, C=5, up=(0, 1, 0)); b.grid('hat7', p, W(p.P), 'gold', GOLD, group=130, v=(0.3, 0.5))

    def spectacles(self, y=1.5265, r=0.0300, x=0.0402):
        sk, b = self.sk, self.b
        for s in (1, -1): self.hoop(f'ear{5 + (s > 0)}', V(s * x, y, 0.1085), r, 0.0019, 'head', 131 + (s > 0), (s * 0.34, -0.04, 1)); p = tube([V(s * (x + r * 0.94), y + 0.004, 0.0985), V(s * 0.094, y + 0.006, 0.050), V(s * 0.104, y + 0.004, 0.000)], 0.0018, C=4, up=(0, 1, 0)); b.grid(f'ear{7 + (s > 0)}', p, solid(sk, p.P, 'head'), 'gold', GOLD, group=133 + (s > 0), v=(0.3, 0.5))
        p = tube([V(-(x - r * 0.92), y + 0.006, 0.1150), V(0, y + 0.011, 0.1200), V(x - r * 0.92, y + 0.006, 0.1150)], 0.0019, C=4, up=(0, 1, 0)); b.grid('ear9', p, solid(sk, p.P, 'head'), 'gold', GOLD, group=135, v=(0.3, 0.5))

    def earrings(self, r=0.0150, sides=(1, -1), y=1.4790):
        for s in sides: self.hoop(f'ear{3 + (s > 0)}', V(s * 0.1035, y - (r - 0.0125), -0.010), r, 0.0026, 'head', 90 + (s > 0), (1, 0, 0.35 * s))

    # ================================================================================================= round the neck and body
    def necklace(self, n=(0, 22, -22, 44, -44), size=1.0, drop=0.066, chart='shell', top=1.302, mark=CLOTH, big=1.5, cord=True):
        """beads or shells on a cord, the biggest in the middle"""
        sk, b = self.sk, self.b; m = self.r(12, 20); y = lambda a: top - drop * math.cos(a) ** 2 * (math.cos(a) > 0) - 0.004
        if cord: P = [torso_r(a, y(a), 0.010) for a in np.arange(m) / m * TAU]; G = np.array([[p + V(0, 0.0035 * math.cos(t), 0) + unit(p * V(1, 0, 1)) * 0.0035 * math.sin(t) for p in P] for t in np.linspace(0, TAU, 5)]); b.grid('necklace', Piece(G), solid(sk, G, 'chest'), 'strap', CLOTH, group=57, ink=0.6)
        for i, d in enumerate(n): a = math.radians(d); q = torso_r(a, y(a) - 0.004, 0.015); k = (big if d == 0 else 1.0) * size; s = rbox(q, (0.0115 * k, 0.0120 * k, 0.0095 * k), ry(d), 2.1, self.r(6, 9), 0.75, 'low'); b.grid(f'necklace{i}', s, solid(sk, s.P, 'chest'), chart, mark, group=160 + i)

    def round(self, name, C_, out, h, th, chart, group, W=None, v=(0, 1), mark=CLOTH):
        """a flat band lying along a closed line of places, each with the way out from the body: half width h, thickness th"""
        n = len(C_); T = unit(np.roll(C_, -1, 0) - np.roll(C_, 1, 0)); O = unit(out - T * (out * T).sum(1, keepdims=True)); S = np.cross(T, O); h = np.broadcast_to(h, (n,))[:, None]; G = np.array([C_ - S * h, C_ - S * h * 0.94 + O * th, C_ + O * th * 1.25, C_ + S * h * 0.94 + O * th, C_ + S * h]); p = Piece(G); q = np.cross(G[2, 1] - G[2, 0], G[3, 0] - G[2, 0]); p.flip = bool(np.dot(q, O[0]) < 0); self.b.grid(name, p, (W or (lambda P: torso_w(self.sk, P)))(G), chart, mark, group=group, v=v); return p

    def sling_line(self, side=1, low=0.965, high=1.306, grow=0.0095, n=None):
        """a line round the trunk from one shoulder to the other hip; side: the hip it comes down to (1 his left)"""
        n = n or self.r(18, 32); a = np.arange(n) / n * TAU; ym, am = (low + high) / 2, (high - low) / 2; c = np.cos(a + side * math.pi / 2); y = ym + am * np.sign(c) * np.abs(c) ** 0.92; P = np.array([torso_r(t, min(q, 1.308), grow) for t, q in zip(a, y)]); return P, unit(np.stack([np.sin(a), 0.55 * ss(1.22, 1.30, y), np.cos(a)], 1))

    def sling(self, side=1, w=0.0155, low=0.965, chart='strap', group=170, name='sling', grow=0.0095): P, O = self.sling_line(side, low, grow=grow); self.round(name, P, O, w, 0.0045, chart, group)
    def coil(self, side=1, n=3, low=1.000, r=0.0130, chart='rope'):
        """a coil of rope over one shoulder and across the chest"""
        sk, b = self.sk, self.b; c = self.r(5, 7)
        for i in range(n):
            P, O = self.sling_line(side, low + 0.030 * i, 1.306, 0.010 + r * (0.8 + 0.5 * (i % 2)), self.r(20, 36)); T = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)); O = unit(O - T * (O * T).sum(1, keepdims=True)); S = np.cross(T, O); G = np.array([P + (O * math.cos(q) + S * math.sin(q)) * r for q in np.linspace(0, TAU, c)]); p = Piece(G); q = np.cross(G[0, 1] - G[0, 0], G[1, 0] - G[0, 0]); p.flip = bool(np.dot(q, O[0]) < 0); b.grid(f'sling{i}', p, torso_w(sk, G), chart, CLOTH, group=170 + i)

    def loops(self, side=-1, n=3, r=0.0120, chart='rope'):
        """rope hung in loops over one shoulder: down the front, down the back, and over"""
        sk, b = self.sk, self.b
        for i in range(n):
            x = side * (0.088 + 0.019 * i); y = 1.170 - 0.030 * ((i * 2) % 3); f, k = torso_at(x * 0.9, y, True, 0.022), torso_at(x * 0.9, y + 0.02, False, 0.022); top = V(x * 1.02, 1.318 + 0.004 * i, -0.012); mid = lambda e, z: V(x * 1.03, 1.262, z)
            P = [top + V(0, 0, 0.030), mid(f, 0.088), f + V(0, 0.030, 0.004), f + V(side * 0.014, 0, 0.002), f + V(side * 0.030, 0.034, -0.004), V(x + side * 0.034, 1.250, 0.066), V(x + side * 0.030, 1.300, -0.010), V(x + side * 0.032, 1.250, -0.088), k + V(side * 0.028, 0.030, 0.004), k + V(side * 0.012, 0, 0), k + V(0, 0.034, 0), mid(k, -0.100), top + V(0, 0, -0.030), top + V(0, 0.004, 0)]
            p = tube(P, r, C=self.r(5, 7), up=(1, 0, 0), R=self.r(20, 34)); b.grid(f'sling{10 + i}', p, self.cloth_w(p.P), chart, CLOTH, group=190 + i)

    def satchel(self, side=1, o=V(0.168, 0.875, 0.034), size=(0.026, 0.056, 0.064), rolls=0, brushes=0):
        """a leather bag on the hip, its flap over it, and what stands out of it"""
        sk, b = self.sk, self.b; o = o * V(side, 1, 1); h = V(*size); W = lambda P: solid(sk, P, 'pouch') * 0.6 + solid(sk, P, 'hips') * 0.4; M = rz(side * 5); C = self.r(10, 14)
        p = rbox(o, h, M, 4.0, C, 0.25, None if self.hi else 'low', 0.04); b.grid('sack0', p, W(p.P), 'sack', CLOTH, group=175, v=(0, 0.5)); p = rbox(o + M @ V(side * 0.004, h[1] * 0.42, 0), (h[0] * 1.10, h[1] * 0.64, h[2] * 1.05), M, 4.0, C, 0.25, None if self.hi else 'low'); b.grid('sack1', p, W(p.P), 'sack', CLOTH, group=176, v=(0.52, 1.0))
        p = rbox(o + M @ V(side * (h[0] * 1.10 + 0.004), -h[1] * 0.10, 0), (0.0045, 0.0130, 0.0095), M, 3.0, 8, 0.4, 'low'); b.grid('sack2', p, W(p.P), 'gold', GOLD, group=177, v=(0.82, 0.98), u=(0.3, 0.5))
        for i in range(rolls): q = o + V(-side * 0.004, h[1] * 0.6, (i - (rolls - 1) / 2) * 0.034); p = tube([q, q + V(side * 0.010, 0.080 + 0.024 * (i % 2), -0.010 + 0.012 * i)], [0.0145, 0.0145], C=self.r(7, 10), up=(1, 0, 0)); g = np.concatenate([p.P, np.broadcast_to(p.P[-1].mean(0), (1,) + p.P.shape[1:])]); b.grid(f'sack{3 + i}', Piece(g, flip=p.flip), W(g), 'paper', CLOTH, group=178 + i)
        for i in range(brushes): q = o + V(-side * 0.004, h[1] * 0.6, (i - (brushes - 1) / 2) * 0.019); e = q + V(side * 0.004 * (i % 2), 0.070 + 0.014 * ((i * 2) % 3), 0.010 * (i - 1)); p = tube([q, q + (e - q) * 0.62, q + (e - q) * 0.66, q + (e - q) * 0.84, e], [0.0040, 0.0040, 0.0078, 0.0088, 0.0012], C=5, up=(1, 0, 0)); b.grid(f'sack{3 + i}', p, W(p.P), 'brush', CLOTH, group=178 + i, u=(i / 4 + 0.01, (i + 1) / 4 - 0.01))

    # ================================================================================================= on the body
    def lap(self, x, y, g=0.004):
        T = np.array(self.LAP); a, f = np.interp(y, T[:, 0], T[:, 1]) * 1.012, np.interp(y, T[:, 0], T[:, 2]) * 1.012; return V(x, y, (f + g) * max(0.0, 1 - min(1, abs(x) / (a + g)) ** 2.12) ** (1 / 2.12))

    def apron_(self, y0=0.965, y1=0.560, w0=0.112, w1=0.150, bib=None, bow=True, straps='neck', round_=0.0, g=0.0070):
        """an apron tied at the waist; `bib` (top y, half width) carries it up the chest, on a neck loop or crossed straps"""
        sk, b = self.sk, self.b; n, R = self.r(7, 11), self.r(6, 9); G = []
        for i, y in enumerate(np.linspace(y0, y1, R)): t = i / (R - 1); h = w0 + (w1 - w0) * t; G.append([self.lap(h * k * (1 - round_ * t ** 4 * 0.4), y + round_ * 0.09 * t ** 2 * k * k, g + 0.0025 * math.sin(k * 7) * t) for k in np.linspace(-1, 1, n)])
        self.sheet('apron', np.array(G), self.skirt_w, 'apron', 7)
        if bib:
            top, w = bib; G = []
            for i, y in enumerate(np.linspace(y0 - 0.004, top, R)): t = i / (R - 1); h = w0 * 0.92 + (w - w0 * 0.92) * t ** 0.7; G.append([torso_at(h * k, y, True, 0.0075) for k in np.linspace(-1, 1, n)])
            self.sheet('bib', np.array(G), lambda P: torso_w(sk, P), 'bib', 8 + 200)
            for s in (1, -1):
                e = V(s * 0.078, 1.150, 0) if straps == 'neck' else V(-s * 0.050, 1.090, 0); lo = [torso_at(s * w * 0.90, top - 0.012, True, 0.0085), torso_at(s * 0.072, 1.235, True, 0.0085), V(s * 0.078, 1.303, 0.012), V(s * 0.080, 1.312, -0.024), torso_at(s * 0.074 if straps != 'neck' else s * 0.050, 1.262, False, 0.0085), torso_at(e[0] if straps != 'neck' else 0.004 * s, e[1] if straps != 'neck' else 1.252, False, 0.0085)]
                if straps != 'neck': lo.append(torso_at(-s * 0.086, 0.985, False, 0.0085))
                p = tube(lo, 0.0135, 0.0042, C=5, up=(0, 0.35, 1), R=self.r(9, 16), n=1.5); b.grid(f'bib{1 + (s > 0)}', p, self.collar_w(p.P) * 0 + torso_w(sk, p.P), 'tie', CLOTH, group=182 + (s > 0), v=(0.1, 0.9))
        if bow: Nana.apron(self) if False else self.bow_()

    def bow_(self, o=V(0, 0.955, -0.110)):
        sk, b = self.sk, self.b; q = self.BOW
        for s in (1, -1):
            t = tube([o, o + V(s * 0.036, 0.022, -0.016) * q, o + V(s * 0.072, 0.012, -0.014) * q, o + V(s * 0.040, -0.012, -0.018) * q, o], np.array([0.008, 0.017, 0.019, 0.016, 0.008]) * q, 0.0035, C=4, up=(0, 0.2, -1), R=self.r(6, 9), n=1.4); b.grid('bow' + 'LR'[s < 0], t, solid(sk, t.P, 'hips'), 'tie', CLOTH, group=20 + (s > 0), v=(0.0, 0.45)); t = tube([o + V(s * 0.006, -0.004, -0.004), o + V(s * 0.026, -0.080, -0.026 * q), o + V(s * 0.040, -0.120 - 0.060 * q, -0.040 * q ** 2)], np.array([0.009, 0.019, 0.026]) * q, 0.0030, C=4, up=(0, 0.2, -1), R=self.r(4, 6), n=1.4); b.grid('bowtail' + 'LR'[s < 0], t, self.skirt_w(t.P), 'tie', CLOTH, group=22 + (s > 0), v=(0.5, 1.0))
        k = rbox(o + V(0, 0, -0.008), (0.013, 0.014, 0.010), None, 2.6, 8, 0.6, 'low'); b.grid('bowknot', k, solid(sk, k.P, 'hips'), 'tie', CLOTH, group=24, u=(0, 0.3), v=(0, 0.2))

    def sheet(self, name, G, W, chart, group, u=(0, 1), v=(0, 1)):
        """an open cloth that faces forward"""
        p = Piece(G, closed=False); m = G.shape[1] // 2; q = np.cross(G[1, m] - G[0, m], G[0, m + 1] - G[0, m]); p.flip = bool(q[2] > 0); self.b.grid(name, p, W(G), chart, CLOTH, group=group, u=u, v=v)

    def shawl(self, y0=1.300, low=1.060, wide=1.0, seed=2, fringe=True, open_=0.42):
        """a square of wool folded over the shoulders, its corner down the back, open in front"""
        sk, b = self.sk, self.b; n = self.r(15, 27); R = self.r(5, 8); a = np.linspace(open_, TAU - open_, n); G = []
        for i in range(R):
            t = i / (R - 1); row = []
            for q in a:
                back = max(0.0, -math.cos(q)); side = abs(math.sin(q)); y = y0 - t * (y0 - low) * (0.55 + 0.45 * back + 0.10 * (1 - side)); r = torso_r(q, max(1.02, min(1.308, y)), 0.012 + 0.004 * math.sin(q * 9 + seed) * t); k = 1 + wide * side ** 2 * float(ss(0.0, 0.7, t)) * 0.62; row.append(V(r[0] * k, y, r[2] * (1 + 0.10 * t)))
            G.append(row)
        G = np.array(G); I = G * V(0.955, 1, 0.94) + V(0, -0.002, 0); P = np.concatenate([G, I[::-1]]); m = n // 2; W = self.cloth_w(P); p = Piece(P, closed=False); q = np.cross(G[0, m + 1] - G[0, m], G[1, m] - G[0, m]); p.flip = bool(q[2] > 0); b.grid('shawl', p, W, 'shawl', CLOTH, group=184, vs=np.concatenate([np.linspace(0, 0.9, R), np.linspace(0.92, 1, R)]))
        if fringe:
            for j in range(0, n, 1 if self.hi else 2): e = G[-1, j]; d = unit(e * V(1, 0, 1)); t = tube([e + V(0, 0.004, 0), e + V(0, -0.026, 0) + d * 0.003, e + V(0, -0.050, 0) + d * 0.004], [0.0060, 0.0066, 0.0030], C=4, up=d); b.grid(f'shawl{j + 1}', t, self.cloth_w(t.P), 'shawl', CLOTH, group=184, v=(0.80, 0.90), u=(0, 0.05), ink=0.4)

    def gown(self, y1=0.398, bell=1.0, top=0.985, waves=9, name='dress'):
        """a skirt from the waist: `bell` how full, y1 where it ends"""
        T = [(0.985, 0.118, 0.098, 0.098), (0.950, 0.130, 0.110, 0.110), (0.880, 0.164, 0.138, 0.146), (0.780, 0.196, 0.162, 0.174), (0.640, 0.226, 0.184, 0.196), (0.500, 0.254, 0.206, 0.214), (0.400, 0.274, 0.222, 0.228), (0.10, 0.300, 0.245, 0.250)]; ys = [*([top, 0.955, 0.890, 0.790, *np.linspace(0.66, y1, 4)] if y1 < 0.62 else np.linspace(top, y1, 8)), y1 - 0.006, y1 + 0.030]; C = self.r(20, 34); th = np.arange(C) / C * TAU; P = []; k = self.at_gown = lambda y, i: float(np.interp(-y, [-q[0] for q in T], [q[i] for q in T]))
        for i, y in enumerate(ys): e = 1.0 if i < 8 else 0.97 if i == 8 else 0.92; f = 1 + (bell - 1) * float(ss(0.97, 0.80, y)); q = around(C, k(y, 1) * f * e, k(y, 2) * f * e, k(y, 3) * f * e, 2.12); wv = 1 + 0.0105 * float(ss(0.95, 0.5, y)) * np.sin(th * waves + 0.6); P.append(np.stack([q[:, 0] * wv, np.full(C, y), q[:, 1] * wv], 1))
        P = np.array(P); self.b.grid(name, Piece(P), self.skirt_w(P), name, CLOTH, group=6, vs=[0, 0.05, 0.16, 0.32, 0.52, 0.68, 0.82, 0.94, 0.96, 1.0]); self.LAP = [(y, k(y, 1) * (1 + (bell - 1) * float(ss(0.97, 0.80, y))), k(y, 2) * (1 + (bell - 1) * float(ss(0.97, 0.80, y)))) for y in (0.35, 0.45, 0.55, 0.66, 0.78, 0.88, 0.95, 0.985)]

    # ---- sleeves: short and rolled is the shirt's own (Hero.shirt); these are the others
    def long_sleeves(self, tight=1.0, cuff=True, end=0.420, puff=0.0):
        """to the wrist, or to `end` along the arm; `puff` gathers them full above the elbow"""
        sk, b = self.sk, self.b
        for s, S in ((1, 'L'), (-1, 'R')):
            sh, d = sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)); prof = [(0.128, 0.0525), (0.158, 0.0585), (0.196, 0.0575 + puff * 0.7), (0.232, 0.0560 + puff), (0.262, 0.0560 + puff), (0.300, 0.0530 + puff * 0.6), (0.350, 0.0480), (end - 0.012, 0.0430), (end, 0.0350)]; prof = [(a, r * tight if a > 0.17 else r) for a, r in prof if a < end + 0.001 or a == end]; prof = prof if self.hi else [prof[0], *prof[1:-1:2], prof[-2], prof[-1]]
            p = self.ring(sh, d, prof, self.r(10, 16)); b.grid('slv' + S, p, chain(sk, p.P, ['arm' + S, 'fore' + S, 'twist' + S], [0.045, 0.05]), 'slv', CLOTH, group=7 if s > 0 else 8)
            if cuff: p = self.ring(sh, d, [(end - 0.030, 0.0360), (end - 0.028, 0.0455), (end - 0.018, 0.0480), (end + 0.012, 0.0465), (end + 0.017, 0.0430), (end + 0.012, 0.0320)], self.r(9, 16)); b.grid('cuff' + S, p, chain(sk, p.P, ['fore' + S, 'twist' + S], 0.04), 'sleeve', CLOTH, group=73 if s > 0 else 74)

    def puffs(self, r=0.078, end=0.165):
        """short sleeves gathered full, a frill at the end"""
        sk, b = self.sk, self.b
        for s, S in ((1, 'L'), (-1, 'R')):
            sh, d = sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)); prof = [(-0.040, 0.030), (-0.022, r * 0.72), (0.020, r * 0.97), (0.070, r), (0.118, r * 0.92), (end - 0.012, 0.0560), (end, 0.0480), (end + 0.014, 0.0560), (end + 0.026, 0.0640), (end + 0.022, 0.0500)]; prof = prof if self.hi else [prof[k] for k in (0, 1, 3, 4, 6, 8, 9)]; p = self.ring(sh, d, prof, self.r(11, 20)); c = len(p.P[0]); wv = 1 + 0.045 * np.sin(np.arange(c) / c * TAU * 7); P = p.P.copy(); ax = sh + d * ((P - sh) @ d)[..., None]; k = np.interp(np.arange(len(P)), [0, 1, len(P) - 4, len(P) - 1], [0, 1, 0.4, 1.6])[:, None, None]; P = ax + (P - ax) * (1 + (wv[None, :, None] - 1) * k); b.grid('slv' + S, Piece(P, flip=p.flip), chain(sk, P, ['arm' + S, 'fore' + S], 0.045) * 0.55 + self.cloth_w(P) * 0.45, 'slv', CLOTH, group=7 if s > 0 else 8)

    def armband(self, a0=0.400, a1=0.450, r=0.0345, chart='bracer', part='band', mark=CLOTH, sides='LR', v=(0, 1), group=16):
        sk, b = self.sk, self.b
        for s, S in ((1, 'L'), (-1, 'R')):
            if S not in sides: continue
            sh, d = sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)); g = self.ring(sh, d, [(a0 + 0.002, r * 0.74), (a0, r * 1.05), (a0 + 0.006, r * 1.12), (a1 - 0.006, r * 1.02), (a1, r * 0.97), (a1 - 0.002, r * 0.72)], self.r(9, 16), 1.05); b.grid(part + S, g, solid(sk, g.P, ('twist' if a0 > 0.36 else 'fore' if a0 > 0.24 else 'arm') + S), chart, mark, group=group + (s < 0), v=v)

    # ---- the shirt with nothing at the end of its sleeves
    def shirt_(self): self.only(super().shirt, 'cuff')
    def vest(self):
        """no sleeves: past the armhole it is his own shoulder (BARE_ARMS)"""
        self.shirt_(); b = self.b; i = [k for k, (n, _) in enumerate(b.parts) if n == 'shirt'][0]; b.mark[i][b.uv[i][:, 0] > 0.638] = SKIN
    def fray(self): self.arm_rag('cuff', -0.034, 0.018, 0.0006, 0.0462, 0.018, 5, 'sleeve', W=self.cloth_w)
    def bound(self): self.arm_rag('cuff', -0.034, 0.024, 0.0006, 0.0480, 0.002, 5, 'sleeve', W=self.cloth_w)
    def bare_arms(self): self.only(super().arms, 'band')
    def shoes(self): self.only(super().boots, 'top')      # LOW cuts it down to under the ankle bone
    def sash_(self, prof=((1.000, -0.002), (1.002, 0.0070), (0.990, 0.0125), (0.966, 0.0150), (0.936, 0.0130), (0.924, 0.0080), (0.926, -0.002)), a=0.1280, f=0.1010, bk=0.1000, tails=True):
        """a wide silk sash, knotted on the right, two ends hanging"""
        self.strap_belt(prof, a, f, bk); k = rbox(V(-0.084, 0.962, 0.102), (0.023, 0.022, 0.016), ry(-34), 2.3, self.r(8, 10), 0.7, 'low'); self.b.grid('knot', k, solid(self.sk, k.P, 'hips'), 'sash', CLOTH, group=52, v=(0, 0.08))
        if tails: self.strip('sashA', [(-0.084, 0.965, 0.110), (-0.094, 0.900, 0.124), (-0.104, 0.800, 0.136), (-0.098, 0.690, 0.140)], [0.014, 0.034, 0.042, 0.030], ['ropeA1', 'ropeA2'], 'sash', 53, up=(-0.5, 0, 1), v=(0.10, 0.60)); self.strip('sashB', [(-0.096, 0.965, 0.098), (-0.124, 0.905, 0.094), (-0.142, 0.830, 0.098), (-0.146, 0.755, 0.098)], [0.012, 0.028, 0.032, 0.020], ['ropeB1', 'ropeB2'], 'sash', 54, up=(-1, 0, 0.7), v=(0.62, 0.98))
    def ropebelt(self): Deckhand.waist(self)

    # ---- below: long trousers by a profile, turned up, tucked in, or cut at the knee
    def slacks(self): self.trousers([(0.765, 0.0830, 0.093, 0.098), (0.690, 0.0860, 0.090, 0.094), (0.600, 0.0840, 0.088, 0.088), (0.500, 0.0820, 0.086, 0.086), (0.400, 0.0840, 0.088, 0.090), (0.330, 0.0860, 0.090, 0.092), (0.296, 0.0720, 0.076, 0.078), (0.270, 0.0560, 0.058, 0.062)])
    def straight(self): self.trousers([(0.765, 0.0830, 0.093, 0.098), (0.690, 0.0840, 0.088, 0.092), (0.600, 0.0790, 0.082, 0.082), (0.468, 0.0740, 0.079, 0.080), (0.340, 0.0730, 0.078, 0.080), (0.200, 0.0750, 0.082, 0.082), (0.130, 0.0720, 0.082, 0.080), (0.122, 0.0600, 0.066, 0.068)])
    def baggy(self):
        """cut wide, gathered under the knee into a turned-up band"""
        self.trousers([(0.765, 0.0900, 0.104, 0.108), (0.690, 0.0960, 0.104, 0.108), (0.600, 0.0980, 0.104, 0.104), (0.500, 0.0980, 0.104, 0.102), (0.420, 0.0920, 0.098, 0.096), (0.368, 0.0760, 0.080, 0.080), (0.352, 0.0640, 0.066, 0.068)]); self.hems([(0.338, 0.0600), (0.336, 0.0740), (0.342, 0.0800), (0.366, 0.0815), (0.388, 0.0800), (0.392, 0.0750), (0.386, 0.0640)])
    def gathered(self, y=0.330, wide=1.0, band=0.0):
        """full in the leg and drawn in at `y`, over a sock or into a boot"""
        q = lambda a, f, k: (a, 0.0850 * f * k, 0.0920 * f * k, 0.0920 * f * k); self.trousers([(0.765, 0.0860, 0.098, 0.102), q(0.690, 1.03, wide), q(0.600, 1.02, wide), q(0.500, 1.02, wide), q(y + 0.100, 1.05, wide), q(y + 0.045, 1.00, wide), q(y + 0.010, 0.80, wide), (y, 0.0600, 0.062, 0.064)])
        if band: self.hems([(y - 0.040, 0.0540), (y - 0.041, 0.0640), (y - 0.034, 0.0680), (y - 0.004, 0.0690), (y + 0.010, 0.0660), (y + 0.012, 0.0560)])
    def cropped(self): self.trousers([(0.765, 0.0830, 0.093, 0.098), (0.690, 0.0860, 0.090, 0.092), (0.600, 0.0850, 0.089, 0.088), (0.520, 0.0830, 0.087, 0.086), (0.430, 0.0860, 0.090, 0.090), (0.375, 0.0860, 0.090, 0.090), (0.352, 0.0760, 0.078, 0.078)])
    shorts_ = H.Hero.shorts
    breeches, coat_sleeves, high_collar, lapels, skirts, tails, kerchief = Fitch.breeches, Fitch.slv, Fitch.collar, Fitch.lapels, Fitch.skirts, Pip.tails, Pip.kerchief
    tricorn = Cutthroat.tricorn; clogs = shoes; sandals = Nana.sandals; bandana = Deckhand.bandana

    CHART = {}
    BASE = dict(head=(400, 290), shirt=(600, 230), hair=(320, 230), hair2=(190, 150), scalp=(120, 60), neck=(220, 130), arm=(110, 170), hand=(150, 120), leg=(130, 120), ear=(50, 50), gold=(130, 80), belt=(280, 40), sole=(170, 46), collar=(280, 60), sleeve=(190, 60), boot=(200, 130), boottop=(170, 66),
                trousers=(430, 300), hem=(200, 46), straw=(420, 190), ribbon=(110, 220), bandana=(330, 150), nose=(64, 64), strap=(240, 40), rope=(260, 60), sack=(220, 150), brush=(80, 80), paper=(90, 90), apron=(270, 260), bib=(200, 160), tie=(120, 90), shawl=(420, 170), dress=(620, 260), slv=(170, 130), bracer=(120, 50), sash=(110, 230), shell=(50, 50),
                pony=(150, 240), glass=(50, 40), foot=(150, 100), coat=(560, 230), lapel=(80, 130), crown=(200, 80), brim=(420, 130), tails=(330, 80), scarf=(180, 150), shorts=(380, 250), wood=(120, 80), net=(200, 100), crab=(110, 80), rib=(220, 60))

    def charts(self):
        """each chart it wears, at the size it needs; a figure asks for its own in CHART"""
        c = {k: v for k, v in self.BASE.items() if k in {q for _, q in self.b.parts}}; c.update({k: v for k, v in self.CHART.items() if k in {q for _, q in self.b.parts}}); return self.b.room(c)
