"""hero_sculpt.py: the hero's body from numbers (V3; the picture is docs/v3/art/hero/hero-b-sailor.jpg).

Metres, +Y up, +Z ahead, +X his left. One function a garment: hair, scarf, shirt, trim and pack are separate pieces, so
another design swaps a function. `lod` 'desktop' or 'phone' sets rows and columns; both share the charts, so one paint fits.
"""
import math

import numpy as np

from mesh import Body, Cage, Piece, TAU, V, around, at_y, chain, crom, frames, solid, ss, tube, unit
from rig import DRAFT_BODY, HERO_BODY, Skeleton

SKIN, FACE, HAIR, GOLD, CLOTH = (0, 0, 1, 0), (1, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1), (0, 0, 0, 0)

# ---- the head's own space, for placing hair ------------------------------------------------------------
HC, HR = V(0, 1.562, -0.010), V(0.106, 0.133, 0.120)


def hp(az, el, r=1.0):
    """a place round the head: az degrees from the front to his left, el up, r times the scalp"""
    a, e = math.radians(az), math.radians(el)
    return HC + HR * V(math.sin(a) * math.cos(e), math.sin(e), math.cos(a) * math.cos(e)) * r


EXTRA = [('hairF', 'head', hp(-8, 58, 1.10)), ('hairT', 'head', hp(40, 72, 1.05)), ('hairL', 'head', hp(88, 38, 1.02)), ('hairR', 'head', hp(-86, 38, 1.02)), ('hairB', 'head', hp(170, 12, 1.02)),
         ('scarfA1', 'chest', V(0.096, 1.328, 0.022)), ('scarfA2', 'scarfA1', V(0.168, 1.352, -0.034)), ('scarfA3', 'scarfA2', V(0.246, 1.334, -0.086)),
         ('scarfB1', 'chest', V(0.096, 1.322, 0.014)), ('scarfB2', 'scarfB1', V(0.146, 1.326, -0.052)), ('scarfB3', 'scarfB2', V(0.190, 1.284, -0.104)),
         ('rope1', 'hips', V(-0.074, 0.958, 0.112)), ('rope2', 'rope1', V(-0.078, 0.890, 0.128)), ('pouch', 'hips', V(0.142, 0.962, 0.050)), ('pack', 'chest', V(0, 1.180, -0.120))]


# ---- proportions: heights as sculpted -> heights as worn; the head about its chin; the arms go with the shoulder
FIT_Y = [(-1, -1), (0.30, 0.30), (0.468, 0.508), (0.845, 0.930), (0.97, 1.060), (1.12, 1.193), (1.165, 1.234), (1.33, 1.390), (1.424, 1.414), (3, 2.99)]
CHIN, HEAD_K, ARM_DY = (1.424, 1.414), 1.12, HERO_BODY['shoulder_y'] - DRAFT_BODY['shoulder_y']
fit_y = lambda y: np.interp(y, [a for a, _ in FIT_Y], [b for _, b in FIT_Y])
fit_head = lambda P: np.stack([P[..., 0] * HEAD_K, CHIN[1] + (P[..., 1] - CHIN[0]) * HEAD_K, P[..., 2] * HEAD_K], -1)


def fit(P, name, arm=None):
    P = np.array(P, float); part = name.rstrip('0123456789LR')
    if part in ('head', 'ear', 'scalp', 'fore', 'sweep', 'side', 'crown', 'right', 'back', 'nape'): return fit_head(P)
    if part == 'collar': P[..., 1] += 0.062; return P
    if part in ('arm', 'band', 'cuff', 'palm', 'index', 'fingers', 'thumb'): P[..., 1] += ARM_DY; return P
    y = fit_y(P[..., 1]); P[..., 1] = y if arm is None else y * (1 - arm) + (P[..., 1] + ARM_DY) * arm; return P


def skeleton(draft=False):
    if draft: return Skeleton(DRAFT_BODY, EXTRA)
    return Skeleton(HERO_BODY, [(n, p, fit(q, 'head' if n.startswith('hair') else 'x')) for n, p, q in EXTRA])


def loft_y(rows, ys, C, n=2.0, ths=None):
    """rows (y, x, z, half width, front, back) smooth between; ys the heights cut"""
    x, z, a, f, b = at_y(rows, np.asarray(ys, float)); out = []
    for i, y in enumerate(ys):
        k = n if np.isscalar(n) else float(np.interp(y, [q[0] for q in n], [q[1] for q in n]))
        if ths is None: s = around(C, a[i], f[i], b[i], k)
        else:
            th = np.radians(ths); e = 2 / k; sn, cs = np.sin(th), np.cos(th)
            s = np.stack([a[i] * np.sign(sn) * np.abs(sn) ** e, np.where(cs > 0, f[i], b[i]) * np.sign(cs) * np.abs(cs) ** e], 1)
        out.append(np.stack([x[i] + s[:, 0], np.full(len(s), y), z[i] + s[:, 1]], 1))
    return np.array(out)


def rbox(c, h, R=None, n=4.0, C=12, bev=0.25, rows=None, belly=0.0):
    """a soft box: half sizes h (x, y, z) about c, turned by R; closed top and bottom"""
    v = [-1, -1, -1 + bev * 0.4, -1 + bev, 0, 1 - bev, 1 - bev * 0.4, 1, 1]; s = [0.001, 1 - bev * 0.9, 1 - bev * 0.28, 1, 1 + belly, 1, 1 - bev * 0.28, 1 - bev * 0.9, 0.001]
    if rows == 'low': v = [-1, -1, -1 + bev, 1 - bev, 1, 1]; s = [0.001, 1 - bev * 0.7, 1 + belly, 1, 1 - bev * 0.7, 0.001]
    P = []
    for y, k in zip(v, s):
        q = around(C, h[0] * k, h[2] * k, h[2] * k, n); P.append(np.stack([q[:, 0], np.full(C, y * h[1]), q[:, 1]], 1))
    P = np.array(P)
    if R is not None: P = P @ np.asarray(R).T
    return Piece(P + np.asarray(c), closed=True, flip=False)


def ry(d): a = math.radians(d); c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rx(d): a = math.radians(d); c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rz(d): a = math.radians(d); c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


# ---- the numbers of the torso, shared by the shirt and what lies on it ----------------------------------------
SHIRT = [(0.968, 0, 0.000, 0.119, 0.090, 0.086), (0.996, 0, 0.000, 0.131, 0.101, 0.094), (1.050, 0, -0.002, 0.128, 0.098, 0.094), (1.110, 0, -0.004, 0.128, 0.099, 0.098), (1.165, 0, -0.006, 0.130, 0.101, 0.102),
         (1.212, 0, -0.010, 0.129, 0.097, 0.100), (1.254, 0, -0.012, 0.118, 0.086, 0.092), (1.290, 0, -0.014, 0.090, 0.066, 0.076), (1.312, 0, -0.016, 0.062, 0.049, 0.058)]


def torso_r(th, y, grow=0.0):
    """the shirt's surface at an angle round the body (0 ahead, + to his left)"""
    x, z, a, f, b = (q[0] for q in at_y(SHIRT, [y])); s, c = math.sin(th), math.cos(th); e = 2 / 2.15
    return V((a + grow) * math.copysign(abs(s) ** e, s), y, z + ((f if c > 0 else b) + grow) * math.copysign(abs(c) ** e, c))


def torso_at(x, y, front=True, grow=0.0):
    """the shirt's surface over a given x"""
    _, z, a, f, b = (q[0] for q in at_y(SHIRT, [y])); k = max(0.0, 1 - min(1, abs(x) / (a + grow)) ** 2.15) ** (1 / 2.15)
    return V(x, y, z + ((f + grow) * k if front else -(b + grow) * k))


def torso_w(sk, P):
    P = np.asarray(P).reshape(-1, 3); W = chain(sk, P, ['hips', 'spine', 'chest'], [0.045, 0.06])
    return W


class Hero:
    """Kit; the rest of the cast (cast.py) are the same drawing worn by another body, some garments swapped"""
    PARTS = 'head hair neck shirt collar scarf arms hands shorts legs boots belt pack'
    # how far down the arm the sleeve's first ring slides under the armpit (0: it tucks up into a fold, which Kit's strap hides)
    ARMPIT = 0.0

    def __init__(self, lod='desktop', size=1024):
        self.hi = lod == 'desktop'; self.sk = self.skeleton(True); self.b = Body(self.sk, size)
        for f in self.PARTS.split(): getattr(self, f)()
        b = self.b; ia = [self.sk.index['armL'], self.sk.index['armR']]; b.draft = np.concatenate(b.pos)
        for i, (n, _) in enumerate(b.parts): b.pos[i] = self.fit(b.pos[i], n, b.w[i][:, ia].sum(1) if n == 'shirt' else None)
        self.sk = b.sk = self.skeleton(); b.pack(self.charts()); b.finish()

    def skeleton(self, draft=False): return skeleton(draft)
    def fit(self, P, name, arm=None): return fit(P, name, arm)
    def charts(self): return CHARTS

    def r(self, lo, hi): return hi if self.hi else lo

    # ---- head
    def head(self):
        sk, b = self.sk, self.b
        rows = [(1.424, 0, 0.070, 0.010, 0.012, 0.012), (1.432, 0, 0.056, 0.026, 0.031, 0.030), (1.446, 0, 0.034, 0.048, 0.057, 0.054), (1.466, 0, 0.012, 0.0685, 0.083, 0.078), (1.490, 0, 0.002, 0.0825, 0.0960, 0.098),
                (1.515, 0, 0, 0.0895, 0.1000, 0.110), (1.545, 0, 0, 0.0945, 0.1005, 0.118), (1.580, 0, 0, 0.0960, 0.1000, 0.120), (1.615, 0, -0.002, 0.0920, 0.0960, 0.116), (1.650, 0, -0.005, 0.0760, 0.0780, 0.096), (1.675, 0, -0.008, 0.050, 0.050, 0.064), (1.690, 0, -0.010, 0.012, 0.012, 0.016)]
        ys = self.r([1.424, 1.433, 1.448, 1.468, 1.488, 1.497, 1.512, 1.545, 1.590, 1.64], [1.424, 1.428, 1.435, 1.446, 1.458, 1.472, 1.486, 1.4925, 1.499, 1.510, 1.525, 1.545, 1.57, 1.6, 1.635, 1.665])
        half = self.r([0, 7, 22, 42, 64, 90, 128], [0, 6, 13, 23, 34, 47, 62, 78, 96, 120, 150]); ths = half + [180] + [360 - a for a in half[:0:-1]]
        P = loft_y(rows, ys, 0, [(1.424, 2.0), (1.47, 2.15), (1.50, 2.4), (1.56, 2.4), (1.66, 2.1)], ths)
        # the nose: a small wedge, its tip up
        y, x, front = P[..., 1], P[..., 0], P[..., 2] > 0.03
        up = np.where(y > 1.497, np.exp(-((y - 1.497) / 0.016) ** 2), np.exp(-((y - 1.497) / 0.0062) ** 2)); P[..., 2] += front * 0.0125 * up * np.exp(-(x / 0.0075) ** 2)
        # sockets a hair's breadth back, cheeks full
        P[..., 2] -= front * 0.0035 * np.exp(-((y - 1.533) / 0.016) ** 2) * np.exp(-((np.abs(x) - 0.040) / 0.02) ** 2)
        q = Piece(P); N = unit(np.stack([P[..., 0] / 0.0118, (P[..., 1] - 1.55) / 0.040, P[..., 2] / 0.0105], -1))
        jaw = ss(1.482, 1.440, P[..., 1]) * ss(0.0, 0.055, P[..., 2]) * 0.9
        W = np.zeros((P.shape[0] * P.shape[1], len(sk.names))); W[:, sk.index['head']] = 1 - jaw.reshape(-1); W[:, sk.index['jaw']] = jaw.reshape(-1)
        a = np.radians(np.array([t if t <= 180 else t - 360 for t in ths] + [360 - 0.001]))
        # the chart runs from the back round his right side to the face and on: the face gets most of it
        us = np.concatenate([0.5 + np.sign(np.sin(a[:-1])) * (np.abs(a[:-1]) / math.pi) ** 0.8 * 0.5, [0.5]]); m = P.shape[1]; k = half.index(half[-1]) + 1
        # (columns start at the front, so the seam is put behind him by rolling them)
        r_ = k + 1; P2 = np.concatenate([P[:, r_ - 1:], P[:, :r_]], 1); N2 = np.concatenate([N[:, r_ - 1:], N[:, :r_]], 1); W = W.reshape(P.shape[0], m, -1); W2 = np.concatenate([W[:, r_ - 1:], W[:, :r_]], 1)
        th = np.array(ths, float); th2 = np.concatenate([th[r_ - 1:] - 360, th[:r_]]); us = 0.5 + np.sign(th2) * (np.abs(th2) / 180) ** 0.8 * 0.5
        vs = (np.array(ys) - ys[0]) / (ys[-1] - ys[0])
        b.grid('head', Piece(P2, closed=False), W2, 'head', FACE, group=1, us=us, vs=vs, N=N2)
        for s, S in ((1, 'L'), (-1, 'R')):
            p = tube([V(s * 0.086, 1.492, -0.004), V(s * 0.101, 1.503, -0.010), V(s * 0.108, 1.526, -0.020), V(s * 0.103, 1.548, -0.026), V(s * 0.088, 1.554, -0.018)], [0.004, 0.009, 0.0125, 0.0115, 0.004], [0.003, 0.0065, 0.0075, 0.007, 0.003], C=self.r(6, 8), up=(s, 0, 0.3), R=self.r(5, 7))
            b.grid('ear' + S, p, solid(sk, p.P, 'head'), 'ear', SKIN, group=2)

    # ---- hair
    def lock(self, pts, w, th, bone, k0=0.25, name='lock', rows=None, wide=0.36, curl=0.0, sharp=1.6):
        """a curved lock: control places round the head, half width, thickness; fat a third of the way, then to a point"""
        sk = self.sk; R = rows or self.r(6, 9); t = np.linspace(0, 1, R) ** 0.92; P = crom([hp(*q) for q in pts], t); C = self.r(5, 6)
        T = unit(np.gradient(P, axis=0)); rad = unit((P - HC) / HR); N = np.zeros_like(P); prev = rad[0]
        for i in range(R):
            n = rad[i] * (1 - 0.55 * t[i]) + prev * 0.55 * t[i]; n = n - T[i] * np.dot(n, T[i]); prev = N[i] = unit(n)
        S = np.cross(T, N); prof = np.where(t < wide, 0.62 + 0.38 * ss(0, wide, t), np.clip(1 - np.clip((t - wide) / (1 - wide), 0, 1) ** sharp, 0, 1)); tk = np.where(t < 0.3, 0.7 + 0.3 * ss(0, 0.3, t), 1 - np.clip((t - 0.3) / 0.7, 0, 1) ** 1.8)
        # a ridge along the top, thin edges: one bold plane each side of it
        ang = {5: [(0, 1.0), (0.78, 0.36), (0.72, -0.42), (-0.72, -0.42), (-0.78, 0.36)], 6: [(0.0, 1.0), (0.62, 0.58), (1.0, -0.12), (0.45, -0.55), (-0.45, -0.55), (-1.0, -0.12), (-0.62, 0.58)]}[C]
        G = np.array([[P[i] + S[i] * a * w * prof[i] + N[i] * h * th * tk[i] for a, h in ang] for i in range(R)])
        G[-1] = P[-1]; p = Piece(G); W = np.zeros((G.shape[0] * G.shape[1], len(sk.names))); m = np.repeat(ss(k0, 1.0, t) * 0.85, G.shape[1]); W[:, sk.index[bone]] = m; W[:, sk.index['head']] = 1 - m
        c = P[:, None] - N[:, None] * th * 0.6; geo = unit(G - c); sph = unit((G - HC) / HR); top = ss(-0.25, 0.45, (geo * sph).sum(-1))[..., None]; Nn = unit(geo * (1 - 0.4 * top) + sph * 0.52 * top)
        j = getattr(self, 'nlock', 0); self.nlock = j + 1; u0 = (j % 6) / 6
        self.b.grid(f'{name}{j}', p, W, 'hair', HAIR, group=100 + j, u=(u0 + 0.004, u0 + 1 / 6 - 0.004), N=Nn, vs=0.02 + 0.96 * t)

    def hair(self):
        sk, b = self.sk, self.b
        # the cap: the hair's own bulk, thick on top, thin at the hairline, short at the nape; the wedges grow out of it
        C = self.r(16, 24); R = self.r(6, 8); az = np.arange(C) / C * 360 - 180; low = np.interp(az, [-180, -150, -118, -96, -76, -52, -28, 0, 28, 52, 76, 96, 118, 150, 180], [-30, -28, -16, 6, 12, 26, 38, 40, 36, 24, 12, 6, -16, -28, -30])
        ks = np.linspace(0.02, 1, R); bulk = np.interp(ks, [0, 0.35, 0.75, 0.93, 1], [1.17, 1.17, 1.12, 1.05, 0.95])
        P = np.array([[hp(a, 90 - (90 - l) * r, k) for a, l in zip(az, low)] for r, k in zip(ks, bulk)]); p = Piece(P, flip=True)
        b.grid('scalp', p, solid(sk, P, 'head'), 'scalp', HAIR, group=3, N=unit((P - HC) / HR))
        L = self.lock; big = dict(wide=0.26, sharp=1.12, k0=0.5); R1 = self.r(8, 12)
        # (a wedge lies on the cap for its first half, then leaves it in a curve and thins all the way to its tip)
        # the fringe, from a parting over his right brow: one broad sweep to his left, one loose lock between the brows, one flick to his right
        L([(-36, 72, 1.04), (-6, 58, 1.27), (30, 38, 1.32), (62, 20, 1.38), (84, 10, 1.62), (94, 14, 2.02)], 0.062, 0.028, 'hairF', name='fore', rows=R1, **big)
        L([(-30, 70, 1.06), (-14, 50, 1.30), (3, 30, 1.27), (7, 10, 1.13), (0, -3, 1.05)], 0.032, 0.017, 'hairF', name='fore', rows=R1, wide=0.3, sharp=1.2)
        L([(-34, 72, 1.04), (-52, 50, 1.26), (-68, 28, 1.30), (-86, 12, 1.42), (-100, 12, 1.70), (-104, 20, 1.98)], 0.052, 0.024, 'hairR', name='fore', rows=R1, **big)
        # the top: blown up and out to his left, each longer than the one before it
        L([(-40, 56, 1.08), (-32, 72, 1.27), (28, 74, 1.38), (56, 62, 1.58), (66, 54, 1.86), (66, 56, 2.18)], 0.068, 0.040, 'hairT', name='crown', rows=R1, **big)
        L([(-90, 58, 1.08), (-116, 76, 1.28), (110, 80, 1.38), (92, 66, 1.58), (86, 58, 1.86), (80, 60, 2.16)], 0.074, 0.042, 'hairT', name='crown', rows=R1, **big)
        L([(-20, 66, 1.08), (-52, 68, 1.28), (-78, 60, 1.40), (-88, 52, 1.62), (-86, 54, 1.96)], 0.056, 0.032, 'hairT', name='crown', rows=R1, **big)
        # his left: two thrown out over the ear
        L([(20, 66, 1.06), (58, 54, 1.26), (82, 38, 1.38), (96, 26, 1.64), (102, 26, 2.16)], 0.060, 0.028, 'hairL', name='sweep', rows=R1, **big)
        L([(66, 54, 1.04), (92, 30, 1.22), (106, 10, 1.34), (112, 0, 1.58), (112, 2, 1.96)], 0.050, 0.025, 'hairL', name='sweep', rows=R1, **big)
        # his right: one out, one small under it
        L([(-58, 64, 1.04), (-82, 50, 1.24), (-98, 34, 1.36), (-106, 26, 1.62), (-106, 32, 2.04)], 0.056, 0.027, 'hairR', name='right', rows=R1, **big)
        L([(-78, 50, 1.04), (-100, 26, 1.20), (-114, 8, 1.30), (-122, -2, 1.50), (-124, 0, 1.80)], 0.046, 0.023, 'hairR', name='right', rows=R1, **big)
        # behind: a burst, up and out, more of it to his left
        L([(-160, 74, 1.04), (150, 62, 1.27), (134, 46, 1.42), (126, 36, 1.72), (122, 40, 2.24)], 0.064, 0.031, 'hairB', name='back', rows=R1, **big)
        L([(-110, 72, 1.04), (-160, 64, 1.27), (-176, 50, 1.42), (176, 40, 1.72), (172, 44, 2.22)], 0.064, 0.031, 'hairB', name='back', rows=R1, **big)
        L([(-108, 66, 1.04), (-128, 48, 1.26), (-138, 34, 1.38), (-138, 24, 1.62), (-132, 28, 2.04)], 0.056, 0.028, 'hairB', name='back', rows=R1, **big)
        L([(-178, 56, 1.04), (166, 32, 1.25), (152, 16, 1.36), (142, 6, 1.60), (138, 8, 2.02)], 0.058, 0.028, 'hairB', name='back', rows=R1, **big)
        L([(-140, 54, 1.04), (-154, 28, 1.25), (-164, 12, 1.35), (-170, 2, 1.56), (-172, 3, 1.94)], 0.056, 0.027, 'hairB', name='back', rows=R1, **big)
        # short at the nape, clear of the neck; a small lock before each ear
        for a, d, w in ((-128, -4, 0.030), (-158, -5, 0.032), (172, 5, 0.032), (142, 6, 0.032), (118, 5, 0.028)):
            L([(a, 14, 1.00), (a + d, -8, 1.20), (a + d * 2, -23, 1.18), (a + d * 3.6, -34, 1.28)], w, 0.016, 'hairB', name='nape', rows=self.r(5, 7), wide=0.25, sharp=1.1)
        for s in (1, -1): L([(s * 70, 30, 1.00), (s * 76, 10, 1.13), (s * 78, -8, 1.10), (s * 74, -20, 1.08)], 0.018, 0.011, 'hairL' if s > 0 else 'hairR', name='side', rows=self.r(5, 7))

    # ---- neck and the chest in the open collar
    def neck(self):
        rows = [(1.130, 0, -0.004, 0.040, 0.082, 0.040), (1.200, 0, -0.008, 0.052, 0.0815, 0.050), (1.255, 0, -0.012, 0.064, 0.068, 0.056), (1.290, 0, -0.012, 0.064, 0.051, 0.052), (1.320, 0, -0.012, 0.0500, 0.044, 0.048), (1.380, 0, -0.006, 0.0465, 0.043, 0.047), (1.470, 0, 0.004, 0.048, 0.043, 0.049)]
        ys = self.r([1.13, 1.20, 1.255, 1.29, 1.325, 1.385, 1.46], [1.13, 1.165, 1.20, 1.23, 1.255, 1.275, 1.295, 1.32, 1.35, 1.39, 1.43, 1.47]); P = loft_y(rows, ys, self.r(12, 16))
        self.b.grid('neck', Piece(P), chain(self.sk, P, ['chest', 'neck', 'head'], [0.02, 0.028]), 'neck', SKIN, group=4)

    # ---- shirt
    def shirt(self):
        sk, b = self.sk, self.b; J = 16; ys = [0.968, 0.996, 1.045, 1.105, 1.165, 1.205, 1.246, 1.286, 1.314]; R = len(ys)
        gap = np.interp(ys, [1.165, 1.205, 1.246, 1.286, 1.314], [0.0, 0.15, 0.33, 0.55, 0.72]); Vx, F, UV = [], [], []
        idx = np.arange(R * (J + 1)).reshape(R, J + 1); idx[:5, J] = idx[:5, 0]
        for i, y in enumerate(ys):
            for j in range(J + 1): Vx.append(torso_r(gap[i] + (TAU - 2 * gap[i]) * j / J, y))
        hole = {S: set() for S in 'LR'}
        for i in range(R - 1):
            for j in range(J):
                if 4 <= i <= 6 and j in (3, 4): continue
                if 4 <= i <= 6 and j in (11, 12): continue
                F.append([idx[i, j], idx[i, j + 1], idx[i + 1, j + 1], idx[i + 1, j]]); UV.append([(j / J, 0.0 + i / (R - 1)), ((j + 1) / J, i / (R - 1)), ((j + 1) / J, (i + 1) / (R - 1)), (j / J, (i + 1) / (R - 1))])
        del hole
        C1 = Cage(Vx, F, UV, np.zeros((len(Vx), 1)))
        # ---- sleeves grow out of the armholes
        V2 = [np.array(v) for v in Vx]; F2 = list(F); UV2 = [[(u * 0.62, v) for u, v in q] for q in UV]
        for s, S, j0 in ((1, 'L', 3), (-1, 'R', 11)):
            ring = [idx[4, j0], idx[4, j0 + 1], idx[4, j0 + 2], idx[5, j0 + 2], idx[6, j0 + 2], idx[7, j0 + 2], idx[7, j0 + 1], idx[7, j0], idx[6, j0], idx[5, j0]]
            sh, d = sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)); up = unit(np.cross(d, [0, 0, 1])) * s; up = up if up[1] > 0 else -up
            c = np.mean([V2[i] for i in ring], 0); al = [math.atan2(np.dot(V2[i] - c, [0, 0, 1]), np.dot(V2[i] - c, up)) for i in ring]
            # evenly spaced round the arm, in the same order as the hole
            o = 1 if ((al[1] - al[0] + math.pi) % TAU - math.pi) > 0 else -1; a0 = np.angle(np.mean([np.exp(1j * (al[k] - o * k * TAU / 10)) for k in range(10)]))
            prev = ring; rows = [(0.028, 0.055, 0.056), (0.072, 0.0545, 0.0545), (0.118, 0.0555, 0.0545), (0.158, 0.0595, 0.0575)]
            for r, (t, ra, rb) in enumerate(rows):
                cur = []
                for k in range(10):
                    a = a0 + o * k * TAU / 10; cur.append(len(V2)); V2.append(sh + d * (t + self.ARMPIT * max(0.0, -math.cos(a)) ** 2 * (r == 0)) + V(0, 0.004, 0) * (1 - r / 3) + up * math.cos(a) * ra + V(0, 0, 1) * math.sin(a) * rb)
                for k in range(10):
                    k2 = (k + 1) % 10; q = [prev[k], prev[k2], cur[k2], cur[k]]; ub = 0.64 if S == 'L' else 0.82; uvq = [(ub + 0.17 * k / 10, r / 4), (ub + 0.17 * (k + 1) / 10, r / 4), (ub + 0.17 * (k + 1) / 10, (r + 1) / 4), (ub + 0.17 * k / 10, (r + 1) / 4)]
                    # wound the same way as the torso, whichever side
                    A = np.array([V2[i] for i in q]); n = np.cross(A[1] - A[0], A[2] - A[0]); out = A.mean(0) - (sh + d * (t - 0.02))
                    if np.dot(n, out) < 0: q, uvq = q[::-1], uvq[::-1]
                    F2.append(q); UV2.append(uvq)
                prev = cur
        P = np.array(V2); W = self.cloth_w(P); c = Cage(P, F2, UV2, W)
        # (the V's two edges meet below the collar: weld them so the cloth is whole)
        c = c.smooth(self.r(1, 2)); c.W = self.cloth_w(c.V)
        # (no line where cloth folds in the armpit: the hull would show through the fold)
        aw = c.W[:, [sk.index['armL'], sk.index['armR']]].sum(1); b.cage('shirt', c, 'shirt', CLOTH, group=5, ink=np.clip(1 - 5 * aw * (1 - aw), 0, 1))
        del C1
        # rolled cuffs: a thick band round each sleeve's end
        for s, S in ((1, 'L'), (-1, 'R')):
            sh, d = sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)); prof = [(0.158, 0.049), (0.176, 0.052), (0.180, 0.059), (0.176, 0.0660), (0.150, 0.0665), (0.126, 0.0650), (0.121, 0.0575)]
            if not self.hi: prof = [prof[k] for k in (0, 2, 3, 5, 6)]
            p = self.ring(sh, d, prof, self.r(10, 20), sq=0.965); b.grid('cuff' + S, p, chain(sk, p.P, ['arm' + S, 'fore' + S], 0.03), 'sleeve', CLOTH, group=7 if s > 0 else 8)

    def ring(self, o, d, prof, C, sq=1.0, back=False):
        """a band turned round an axis: profile [(along, radius)]"""
        up = V(0, 0, 1) - d * d[2]; up = unit(up); side = np.cross(d, up); th = np.arange(C) / C * TAU; P = np.array([[o + d * a + (side * math.sin(t) + up * math.cos(t) * sq) * r for t in th] for a, r in prof])
        return Piece(P, flip=self.outward(P, o, d))

    def outward(self, P, o, d):
        """does the grid need turning over so its outside faces out? (judged at its widest row)"""
        c = P.mean((0, 1)); k = int(np.argmax([np.linalg.norm(np.cross(r - o, d), axis=1).mean() for r in P])); k = min(max(k, 1), len(P) - 2) if len(P) > 2 else 0
        a, b_, e = P[k, 0], P[k, 1], P[k + 1, 0]; n = np.cross(b_ - a, e - a); m = a - o; m = m - d * np.dot(m, d); del c
        return bool(np.dot(n, m) < 0)

    def cloth_w(self, P):
        """the shirt goes with the trunk, and at the shoulder hands over to the collar bone and the arm"""
        sk = self.sk; P = np.asarray(P).reshape(-1, 3); W = torso_w(sk, P)
        for s, S in ((1, 'L'), (-1, 'R')):
            sh = sk.at('arm' + S); d = unit(V(s * 0.90, -0.42, 0)); t = ss(-0.022, 0.052, (P - sh) @ d) * ss(0.055, 0.10, P[:, 0] * s)
            t = t * np.where(P[:, 1] < 1.13, ss(1.02, 1.13, P[:, 1]) if S else 1, 1); cl = ss(0.03, 0.12, P[:, 0] * s) * ss(1.17, 1.27, P[:, 1]) * 0.75 * (1 - t)
            W = W * (1 - t - cl)[:, None]; W[:, sk.index['arm' + S]] += t; W[:, sk.index['clav' + S]] += cl
        return W

    # ---- collar: open, standing at the back, its points turned out
    def collar(self):
        n = self.r(15, 25); t = np.linspace(-1, 1, n); base, ridge, edge = [], [], []
        for q in t:
            s, k = math.copysign(1, q) if q else 1.0, 1 - abs(q)                 # k 0 at the V's side, 1 at the nape
            a = np.interp(k, [0, 0.16, 0.34, 0.6, 1], [0.34, 0.52, 0.86, 1.75, math.pi]) * s; y = np.interp(k, [0, 0.16, 0.34, 0.6, 1], [1.236, 1.274, 1.302, 1.316, 1.322])
            p = torso_r(a, y, 0.003); o = unit(V(math.sin(a), 0, math.cos(a))); h = np.interp(k, [0, 0.10, 0.22, 0.5, 1], [0.004, 0.026, 0.044, 0.046, 0.044]); f = np.interp(k, [0, 0.10, 0.16, 0.24, 0.42, 1], [0.010, 0.040, 0.058, 0.044, 0.030, 0.028]); dn = np.interp(k, [0, 0.10, 0.16, 0.24, 0.42, 1], [0.004, 0.026, 0.044, 0.034, 0.026, 0.026])
            r = p + V(0, h, 0) + o * 0.006; base.append(p - o * 0.004); ridge.append(r); edge.append(r + o * f + V(s * (0.016 if 0.08 < k < 0.24 else 0.0), -dn, 0))
        b_, r_, e_ = np.array(base), np.array(ridge), np.array(edge); mid = (r_ + e_) / 2 + V(0, 0.006, 0); under = e_ - (e_ - r_) * 0.04 + V(0, -0.006, 0); inn = b_ + (r_ - b_) * 0.5 - unit(np.stack([b_[:, 0], 0 * b_[:, 0], b_[:, 2]], 1)) * 0.003
        G = np.array([b_, inn, r_, mid, e_, under, r_ * 0.6 + b_ * 0.4 + unit(np.stack([b_[:, 0], 0 * b_[:, 0], b_[:, 2]], 1)) * 0.006]); p = Piece(G, closed=False, flip=False)
        a, c_, d = G[2, n // 2], G[2, n // 2 + 1], G[3, n // 2]
        if np.cross(c_ - a, d - a)[1] < 0: p.flip = True
        self.b.grid('collar', p, self.collar_w(G), 'collar', CLOTH, group=9, vs=[0, 0.18, 0.36, 0.55, 0.78, 0.84, 1])

    def collar_w(self, P):
        sk = self.sk; W = solid(sk, P, 'chest'); y = np.asarray(P).reshape(-1, 3)[:, 1]; k = ss(1.29, 1.36, y) * 0.35; W[:, sk.index['chest']] = 1 - k; W[:, sk.index['neck']] = k; return W

    # ---- the neckerchief: under the collar, a knot on his left, two tails on the wind
    def scarf(self):
        sk, b = self.sk, self.b; n = self.r(14, 24); a = np.arange(n) / n * TAU
        y = np.interp(np.degrees(a), [0, 30, 60, 100, 180, 260, 300, 335, 360], [1.232, 1.272, 1.306, 1.316, 1.318, 1.310, 1.290, 1.252, 1.232]); hw = np.interp(np.degrees(a), [0, 60, 120, 240, 300, 360], [0.026, 0.017, 0.012, 0.012, 0.018, 0.026])
        G = []
        for th_, y_, h in zip(a, y, hw):
            o = unit(V(math.sin(th_), 0.35, math.cos(th_))); c = torso_r(th_, min(y_, 1.312), 0.0085); c[1] = y_; dn = unit(V(0, -1, 0) + o * 0.35)
            G.append([c + dn * h, c + dn * h * 0.45 + o * 0.0105, c + o * 0.007 - dn * h * 0.05, c - dn * h * 0.55 + o * 0.011, c - dn * h, c - o * 0.006])
        G = np.array(G).transpose(1, 0, 2); G = np.concatenate([G, G[:1]], 0); p = Piece(G, closed=True); q = np.cross(G[1, 1] - G[1, 0], G[2, 0] - G[1, 0]); p.flip = bool(q[2] < 0)
        b.grid('kerchief', p, self.collar_w(G) * 0 + solid(sk, G, 'chest'), 'scarf', CLOTH, group=10, v=(0.0, 0.42))
        k = rbox(V(0.090, 1.324, 0.034), (0.0205, 0.021, 0.0180), rz(-30) @ ry(50), 2.4, self.r(8, 10), 0.7, 'low'); b.grid('knot', k, solid(sk, k.P, 'chest'), 'scarf', CLOTH, group=11, u=(0.0, 0.2), v=(0.45, 0.6))
        A = [V(0.094, 1.328, 0.026), V(0.146, 1.352, -0.016), V(0.212, 1.348, -0.062), V(0.282, 1.306, -0.104), V(0.350, 1.222, -0.134)]
        B = [V(0.094, 1.322, 0.020), V(0.136, 1.332, -0.040), V(0.182, 1.300, -0.092), V(0.218, 1.232, -0.132)]
        for nm, path, w, bones, v0 in (('tailA', A, [0.012, 0.040, 0.054, 0.044, 0.002], ['scarfA1', 'scarfA2', 'scarfA3'], 0.62), ('tailB', B, [0.011, 0.026, 0.029, 0.002], ['scarfB1', 'scarfB2', 'scarfB3'], 0.82)):
            R = self.r(7, 12); p = tube(path, w, [0.007, 0.0045, 0.004, 0.0015][:len(w)] + [0.0012] * max(0, len(w) - 4), C=self.r(4, 6), up=(0.35, 0.30, 1), R=R, n=1.7, twist=-0.35)
            W = chain(sk, p.P, bones, 0.03); W0 = ss(0.0, 0.16, np.repeat(np.linspace(0, 1, R), p.P.shape[1])); W = W * W0[:, None]; W[:, sk.index['chest']] += 1 - W0
            b.grid(nm, p, W, 'scarf', CLOTH, group=12 if nm == 'tailA' else 13, v=(v0, v0 + 0.17))

    # ---- arms
    def arms(self):
        sk, b = self.sk, self.b
        for s, S in ((1, 'L'), (-1, 'R')):
            sh, el, wr = sk.at('arm' + S), sk.at('fore' + S), sk.at('hand' + S); d = unit(el - sh); t = self.r([0.13, 0.19, 0.235, 0.27, 0.32, 0.39, 0.45, 0.480], [0.13, 0.16, 0.195, 0.225, 0.25, 0.275, 0.305, 0.34, 0.375, 0.41, 0.445, 0.480])
            r = np.interp(t, [0.10, 0.17, 0.22, 0.252, 0.30, 0.34, 0.40, 0.45, 0.48], [0.0390, 0.0378, 0.0335, 0.0320, 0.0352, 0.0345, 0.0290, 0.0240, 0.0225]); K_ = (sk.arm if hasattr(sk, 'arm') else 0.474) / 0.474; C = self.r(8, 12); up = V(0, 0, 1); sd = np.cross(d, up); th = np.arange(C) / C * TAU
            # the elbow stands out a little behind, the forearm is wider than it is thick near the wrist
            P = np.array([[sh + d * q * K_ + sd * math.sin(a) * rr * (1 - 0.14 * ss(0.38, 0.47, q)) + up * math.cos(a) * rr * (1 + 0.10 * ss(0.38, 0.47, q)) - up * (0.004 * math.exp(-((q - 0.252) / 0.03) ** 2) * (math.cos(a) < 0)) for a in th] for q, rr in zip(t, r)])
            W = chain(sk, P, ['arm' + S, 'fore' + S, 'twist' + S, 'hand' + S], [0.034, 0.045, 0.012]); p = Piece(P, flip=self.outward(P, sh, d)); b.grid('arm' + S, p, W, 'arm', SKIN, group=14 if s > 0 else 15, v=(0, 1))
            prof = [(0.404, 0.0265), (0.401, 0.0335), (0.407, 0.0372), (0.414, 0.0350), (0.436, 0.0335), (0.444, 0.0350), (0.451, 0.0360), (0.456, 0.0325), (0.453, 0.0255)]
            if not self.hi: prof = [prof[k] for k in (0, 1, 2, 4, 6, 7, 8)]
            prof = [(a * K_, q) for a, q in prof]
            g = self.ring(sh, d, prof, self.r(10, 18), 1.06); b.grid('band' + S, g, chain(sk, g.P, ['fore' + S, 'twist' + S], 0.03) * 0 + solid(sk, g.P, 'twist' + S), 'gold', GOLD, group=16 if s > 0 else 17, v=(0.0, 0.6))

    def hands(self):
        sk, b = self.sk, self.b
        for s, S in ((1, 'L'), (-1, 'R')):
            wr = sk.at('hand' + S); d = unit(wr - sk.at('fore' + S)); inw = V(-s * math.cos(sk.arm_out), -math.sin(sk.arm_out), 0); f = V(0, 0, 1); k = 1.06; at = lambda a, z, i=0.0: wr + (d * a + f * z + inw * i) * k
            C = self.r(8, 10); rows = [(-0.012, 0.0, 0.0225, 0.0185, 0), (0.012, 0.001, 0.0265, 0.0175, 0.001), (0.040, 0.002, 0.0340, 0.0170, 0.003), (0.066, 0.001, 0.0360, 0.0150, 0.003), (0.082, 0.000, 0.0335, 0.0110, 0.003), (0.088, 0.0, 0.020, 0.004, 0.003)]
            P = np.array([[at(a, z + hz * np.sign(math.sin(t)) * abs(math.sin(t)) ** 0.8, i + hi * np.sign(math.cos(t)) * abs(math.cos(t)) ** 0.8) for t in np.arange(C) / C * TAU] for a, z, hz, hi, i in rows]); W = chain(sk, P, ['twist' + S, 'hand' + S], 0.014)
            g = 20 if s > 0 else 30; b.grid('palm' + S, Piece(P, flip=self.outward(P, wr, d)), W, 'hand', SKIN, group=g, v=(0, 0.5))
            tips = [('index', 0.0250, 0.064, 0.0098), ('fingers', 0.0080, 0.071, 0.0100), ('fingers', -0.0095, 0.066, 0.0096), ('fingers', -0.0260, 0.052, 0.0086)]
            for n, (bn, z, ln, r) in enumerate(tips):
                t = self.r([0, 0.42, 0.55, 0.9, 1.0], [0, 0.2, 0.42, 0.52, 0.72, 0.92, 1.0]); path = np.array([at(0.066 + q * (ln + 0.014), z * (1 + 0.10 * q), 0.002 + 0.007 * q * q) for q in t]); rr = np.array([r * (1.0 - 0.16 * q) * (1 if q < 0.99 else 0.35) for q in t]); C = self.r(5, 7)
                p = tube(path, rr, rr, C=C, up=(0, 0, 1), t=np.linspace(0, 1, len(t))); W = chain(sk, p.P, ['hand' + S, bn + 'A' + S, bn + 'B' + S], [0.010, 0.010]); b.grid(f'{bn}{n}{S}', p, W, 'hand', SKIN, group=g + 1 + n, u=(0.25 * n, 0.25 * n + 0.24), v=(0.52, 0.98))
            path = [at(0.010, 0.012, 0.004), at(0.022, 0.026, 0.010), at(0.046, 0.045, 0.017), at(0.066, 0.053, 0.021), at(0.078, 0.056, 0.022), at(0.081, 0.0565, 0.022)]; p = tube(path, [0.011, 0.0130, 0.0108, 0.0098, 0.0085, 0.003], C=self.r(5, 7), up=(0, 1, 0), t=np.linspace(0, 1, self.r(5, 8)))
            b.grid('thumb' + S, p, chain(sk, p.P, ['hand' + S, 'thumbA' + S, 'thumbB' + S], [0.012, 0.009]), 'hand', SKIN, group=g + 6, u=(0.0, 0.24), v=(0.52, 0.98))

    # ---- shorts: wide in the leg, the hem turned
    def shorts(self):
        sk, b = self.sk, self.b; rows = [(0.810, 0, -0.004, 0.150, 0.106, 0.112), (0.850, 0, -0.004, 0.147, 0.104, 0.114), (0.905, 0, -0.003, 0.139, 0.102, 0.110), (0.950, 0, -0.001, 0.129, 0.098, 0.099), (0.988, 0, 0.0, 0.122, 0.092, 0.090)]; ys = [0.988, 0.950, 0.905, 0.852]
        P = loft_y(rows, ys, 16, 2.2); Vx = [q for r in P for q in r]; F, UV = [], []; idx = np.arange(len(ys) * 16).reshape(len(ys), 16)
        for i in range(len(ys) - 1):
            for j in range(16): k = (j + 1) % 16; F.append([idx[i, j], idx[i + 1, j], idx[i + 1, k], idx[i, k]]); a, c, u0, u1 = i / 9, (i + 1) / 9, j / 16, (j + 1) / 16; UV.append([(u0, a), (u0, c), (u1, c), (u1, a)])
        m = [len(Vx), len(Vx) + 1, len(Vx) + 2]; Vx += [V(0, 0.800, -0.062), V(0, 0.785, 0.0), V(0, 0.800, 0.058)]
        legs = [(0.770, 0.0800, -0.002, 0.0770, 0.092, 0.098), (0.715, 0.0850, 0.000, 0.0785, 0.088, 0.092), (0.655, 0.0905, 0.002, 0.0810, 0.086, 0.088), (0.606, 0.0945, 0.003, 0.0850, 0.088, 0.090), (0.600, 0.0945, 0.003, 0.0790, 0.082, 0.084), (0.632, 0.0930, 0.003, 0.0740, 0.077, 0.079)]
        for s in (1, -1):
            ring = [idx[-1, (s * j) % 16] for j in range(9)] + m; prev = ring
            for r, (y, cx, cz, a, bf, bb) in enumerate(legs):
                cur = []
                for j in range(12):
                    t = math.radians(90 + (j - 4) * 30); cur.append(len(Vx)); sn, cs = math.sin(t), math.cos(t); e = 0.92; Vx.append(V(s * (cx + a * math.copysign(abs(sn) ** e, sn)), y, cz + (bf if cs > 0 else bb) * math.copysign(abs(cs) ** e, cs)))
                for j in range(12):
                    k = (j + 1) % 12; a_, c = (3 + r) / 9, (4 + r) / 9; ub = 0.0 if s > 0 else 0.5; u0, u1 = ub + 0.5 * j / 12, ub + 0.5 * (j + 1) / 12; q = [prev[j], cur[j], cur[k], prev[k]]; uv = [(u0, a_), (u0, c), (u1, c), (u1, a_)]
                    F.append(q if s > 0 else q[::-1]); UV.append(uv if s > 0 else uv[::-1])
                prev = cur
        P = np.array(Vx); c = Cage(P, F, UV, np.zeros((len(P), 1))).smooth(1); c.W = self.shorts_w(c.V); b.cage('shorts', c, 'shorts', CLOTH, group=6)

    def shorts_w(self, P):
        sk = self.sk; P = np.asarray(P).reshape(-1, 3); W = np.zeros((len(P), len(sk.names))); side = ss(-0.022, 0.022, P[:, 0]); k = ss(0.915, 0.790, P[:, 1]); W[:, sk.index['hips']] = 1 - k
        # wide cloth over a knee: the hem goes with the thigh and only a little with the shin
        sh = ss(0.60, 0.44, P[:, 1]) * 0.5; W[:, sk.index['legL']] = k * side * (1 - sh); W[:, sk.index['legR']] = k * (1 - side) * (1 - sh); W[:, sk.index['shinL']] = k * side * sh; W[:, sk.index['shinR']] = k * (1 - side) * sh; return W

    def legs(self):
        rows = [(0.225, 0.0995, -0.012, 0.034, 0.032, 0.040), (0.300, 0.098, -0.008, 0.0415, 0.036, 0.050), (0.360, 0.0965, -0.002, 0.0465, 0.040, 0.0560), (0.420, 0.0948, 0.007, 0.0430, 0.0435, 0.0450), (0.465, 0.0942, 0.011, 0.0435, 0.0485, 0.0400), (0.505, 0.0936, 0.011, 0.0450, 0.0470, 0.0430), (0.600, 0.0920, 0.009, 0.0510, 0.0500, 0.0510), (0.680, 0.0900, 0.004, 0.0560, 0.0570, 0.0590)]
        ys = self.r([0.225, 0.30, 0.36, 0.42, 0.465, 0.51, 0.62], [0.225, 0.27, 0.31, 0.345, 0.38, 0.415, 0.44, 0.465, 0.49, 0.52, 0.565, 0.615, 0.67])
        for s, S in ((1, 'L'), (-1, 'R')):
            P = loft_y(rows, ys, self.r(10, 14)); P[..., 0] *= s; self.b.grid('leg' + S, Piece(P, flip=s < 0), self.leg_w(P, S), 'leg', SKIN, group=40 if s > 0 else 41)

    def leg_w(self, P, S): return chain(self.sk, P, ['leg' + S, 'shin' + S], 0.042)

    def boots(self):
        sk, b = self.sk, self.b
        # (height, front, back, half width): contours from the welt up to the shaft
        con = [(0.026, 0.162, -0.084, 0.0560), (0.046, 0.169, -0.086, 0.0600), (0.070, 0.162, -0.083, 0.0585), (0.090, 0.137, -0.078, 0.0535), (0.110, 0.092, -0.073, 0.0470), (0.140, 0.052, -0.070, 0.0445), (0.180, 0.038, -0.068, 0.0465), (0.235, 0.038, -0.068, 0.0495)]
        if not self.hi: con = [con[k] for k in (0, 1, 2, 3, 4, 5, 7)]
        C = self.r(12, 18)
        for s, S in ((1, 'L'), (-1, 'R')):
            P = []
            for y, f, bk, a in con:
                cz = 0.034 if y < 0.1 else -0.004 if y < 0.13 else -0.014; q = around(C, a, f - cz, cz - bk, 2.35 if y < 0.1 else 2.1); inn = 1 - 0.10 * (y < 0.1) * (q[:, 0] * s < 0) * np.clip(1 - np.abs(q[:, 1]) / 0.07, 0, 1); P.append(np.stack([s * 0.100 + q[:, 0] * inn, np.full(C, y), cz + q[:, 1]], 1))
            P = np.array(P); b.grid('boot' + S, Piece(P), self.boot_w(P, S), 'boot', CLOTH, group=42 if s > 0 else 43)
            # the sole: a thick slab, its edge cut into lugs
            so = [(0.000, 0.93), (0.004, 1.0), (0.024, 1.0), (0.030, 0.985), (0.032, 0.90)]; so = so if self.hi else [so[k] for k in (0, 1, 3, 4)]; P = []; C2 = self.r(12, 22)
            for y, k in so: q = around(C2, 0.0655 * k, 0.142 * k, 0.126 * k, 2.6); P.append(np.stack([s * 0.100 + q[:, 0], np.full(C2, y), 0.034 + q[:, 1]], 1))
            P = np.array(P); P = np.concatenate([np.broadcast_to(V(s * 0.1, 0.0, 0.034), (1, C2, 3)), P]); b.grid('sole' + S, Piece(P), self.boot_w(P, S), 'sole', CLOTH, group=44 if s > 0 else 45, vs=np.concatenate([[0], np.linspace(0.25, 1, len(so))]))
            # the turned-down top
            prof = [(0.282, 0.0560), (0.301, 0.0590), (0.307, 0.0665), (0.300, 0.0745), (0.262, 0.0790), (0.224, 0.0815), (0.217, 0.0760), (0.226, 0.0600)]; prof = prof if self.hi else [prof[k] for k in (0, 2, 3, 5, 6, 7)]; C3 = self.r(10, 18)
            P = np.array([[V(s * 0.0995 + r * math.sin(t), y + 0.006 * math.cos(2 * t + 0.6) * (y < 0.28), -0.012 + r * 1.03 * math.cos(t)) for t in np.arange(C3) / C3 * TAU] for y, r in prof]); b.grid('top' + S, Piece(P, flip=True), self.boot_w(P, S), 'boottop', CLOTH, group=46 if s > 0 else 47)

    def boot_w(self, P, S):
        sk = self.sk; P = np.asarray(P).reshape(-1, 3); W = np.zeros((len(P), len(sk.names))); up = ss(0.090, 0.165, P[:, 1]); toe = ss(0.068, 0.118, P[:, 2]) * (1 - up); W[:, sk.index['shin' + S]] = up; W[:, sk.index['toe' + S]] = toe; W[:, sk.index['foot' + S]] = 1 - up - toe; return W

    # ---- belt, buckle, rope and pouch
    def belt(self):
        sk, b = self.sk, self.b; C = self.r(16, 28); prof = [(0.990, -0.002), (0.992, 0.0060), (0.988, 0.0085), (0.955, 0.0095), (0.951, 0.0070), (0.952, -0.002)]; prof = prof if self.hi else [prof[k] for k in (0, 1, 4, 5)]
        P = np.array([[[ (0.1245 + g) * math.sin(t), y, (0.0950 if math.cos(t) > 0 else 0.0940) * math.cos(t) + g * math.cos(t)] for t in np.arange(C) / C * TAU] for y, g in prof]); b.grid('belt', Piece(P, flip=True), solid(sk, P, 'hips'), 'belt', CLOTH, group=50)
        # the buckle: a square frame round a bar
        o = V(0.0, 0.971, 0.1085); w, h, r = 0.034, 0.0255, 0.0058; path = np.array([o + V(x, y, 0) for x, y in ((w, 0), (w, h), (0, h), (-w, h), (-w, 0), (-w, -h), (0, -h), (w, -h))]); K = []
        for k in range(8):
            p = path[k]; out = unit(p - o) * V(1, 1, 0); cr = 1.35 if k % 2 else 1.0; K.append([p + out * r * cr, p + V(0, 0, r * 1.1), p - out * r * cr, p - V(0, 0, r)])
        G = np.array(K).transpose(1, 0, 2); G = np.concatenate([G, G[:1]]); b.grid('buckle', Piece(G, flip=False), solid(sk, G, 'hips'), 'gold', GOLD, group=51, v=(0.62, 0.8))
        p = rbox(o + V(0.0, 0, 0.001), (0.0052, 0.024, 0.0042), None, 3, 6, 0.3, 'low'); b.grid('tongue', p, solid(sk, p.P, 'hips'), 'gold', GOLD, group=52, u=(0, 0.2), v=(0.82, 0.98))
        # rope at the buckle: a bight, a wrap and two loose ends
        X = -0.074; z = lambda y, k=0.0: 0.108 + 0.10 * max(0, 0.96 - y) * 0.35 + k
        loops = [([V(X + 0.012, 0.990, 0.100), V(X + 0.022, 0.985, z(0.98, 0.010)), V(X + 0.028, 0.940, z(0.94, 0.012)), V(X + 0.010, 0.905, z(0.90, 0.014)), V(X - 0.018, 0.912, z(0.91, 0.012)), V(X - 0.022, 0.955, z(0.95, 0.010)), V(X - 0.008, 0.990, 0.100)], 0.0068),
                 ([V(X + 0.024, 0.968, z(0.97, 0.004)), V(X + 0.008, 0.975, z(0.97, 0.018)), V(X - 0.018, 0.964, z(0.96, 0.014)), V(X - 0.026, 0.958, z(0.96, 0.002))], 0.0072),
                 ([V(X + 0.004, 0.965, z(0.96, 0.010)), V(X + 0.006, 0.915, z(0.91, 0.010)), V(X + 0.010, 0.868, z(0.87, 0.012)), V(X + 0.009, 0.838, z(0.84, 0.012))], 0.0066), ([V(X - 0.010, 0.962, z(0.96, 0.008)), V(X - 0.018, 0.905, z(0.90, 0.012)), V(X - 0.017, 0.856, z(0.86, 0.013)), V(X - 0.020, 0.815, z(0.82, 0.013))], 0.0066)]
        for n, (path, r) in enumerate(loops):
            R = self.r(5, 10) if n != 0 else self.r(8, 14); t = np.linspace(0, 1, R); rad = np.full(R, r)
            if n >= 2: rad[-1] = r * 0.3; rad[-2] = r * 1.45
            p = tube(path, rad, C=self.r(5, 6), up=(0, 0, 1), t=t); W = chain(sk, p.P, ['hips', 'rope1', 'rope2'], 0.02) if n != 1 else solid(sk, p.P, 'hips'); yy = p.P.reshape(-1, 3)[:, 1]; k1 = ss(0.965, 0.93, yy); k2 = ss(0.91, 0.86, yy); W = np.zeros_like(W); W[:, sk.index['hips']] = 1 - k1; W[:, sk.index['rope1']] = k1 * (1 - k2); W[:, sk.index['rope2']] = k1 * k2
            b.grid(f'rope{n}', p, W, 'rope', CLOTH, group=53 + n, ink=0.6)
        R_ = ry(58) @ rx(4); c = V(0.142, 0.905, 0.062); C = self.r(10, 14)
        for nm, off, h, n, ch, v in (('pouch', V(0, 0, 0), (0.0385, 0.0450, 0.0190), 4.0, 'pouch', (0, 0.55)), ('flap', V(0, 0.0215, 0.0030), (0.0415, 0.0260, 0.0200), 3.6, 'pouch', (0.57, 1))):
            p = rbox(c + R_ @ off, h, R_, n, C, 0.3, None if self.hi else 'low', 0.03); b.grid(nm, p, solid(sk, p.P, 'pouch') * 0.7 + solid(sk, p.P, 'hips') * 0.3, ch, CLOTH, group=58 + (nm == 'flap'), v=v)
        p = rbox(c + R_ @ V(0, 0.004, 0.0245), (0.0072, 0.0072, 0.0040), R_, 2, 6, 0.6, 'low'); b.grid('stud', p, solid(sk, p.P, 'pouch') * 0.7 + solid(sk, p.P, 'hips') * 0.3, 'gold', GOLD, group=60, u=(0.3, 0.5), v=(0.82, 0.98))

    # ---- pack, straps and bedroll
    def pack(self):
        sk, b = self.sk, self.b; C = self.r(12, 18); low = None if self.hi else 'low'; W = lambda P: solid(sk, P, 'pack')
        p = rbox(V(0, 1.085, -0.168), (0.106, 0.108, 0.056), None, 4.2, C, 0.26, low, 0.03); b.grid('pack', p, W(p.P), 'pack', CLOTH, group=61, v=(0, 0.5))
        p = rbox(V(0, 1.145, -0.180), (0.110, 0.056, 0.053), rx(3), 4.0, C, 0.36, low, 0.02); b.grid('packflap', p, W(p.P), 'pack', CLOTH, group=62, v=(0.52, 1.0))
        for s in (1, -1): p = rbox(V(s * 0.112, 1.050, -0.160), (0.0165, 0.046, 0.036), None, 3.5, self.r(8, 12), 0.35, 'low'); b.grid('pocket' + 'LR'[s < 0], p, W(p.P), 'pouch', CLOTH, group=63 + (s < 0), v=(0, 0.55))
        # its one strap and buckle down the middle
        p = tube([V(0, 1.115, -0.2365), V(0, 1.090, -0.2405), V(0, 1.050, -0.2330)], 0.0125, 0.0045, C=4, up=(0, 0, -1), n=1.2, R=3); b.grid('tab', p, W(p.P), 'strap', CLOTH, group=65, v=(0, 0.2))
        o = V(0, 1.092, -0.2450); K = []; w, h, r = 0.0185, 0.0165, 0.0042
        for x, y in ((w, h), (-w, h), (-w, -h), (w, -h)):
            q = o + V(x, y, 0); out = unit(q - o); K.append([q + out * r, q - V(0, 0, r), q - out * r, q + V(0, 0, r)])
        G = np.array(K).transpose(1, 0, 2); G = np.concatenate([G, G[:1]]); b.grid('packbuckle', Piece(G, flip=True), W(G), 'gold', GOLD, group=66, v=(0.62, 0.8))
        # the bedroll across the top
        L, r0, c = 0.148, 0.0465, V(0, 1.238, -0.160); C = self.r(10, 18); prof = [(-L - 0.002, 0.001), (-L, r0 * 0.86), (-L * 0.965, r0), (0.0, r0 * 1.015), (L * 0.965, r0), (L, r0 * 0.86), (L + 0.002, 0.001)]
        P = np.array([[c + V(x, r * math.cos(t), r * math.sin(t)) for t in np.arange(C) / C * TAU] for x, r in prof]); p = Piece(P, flip=True); b.grid('bedroll', p, W(P), 'roll', CLOTH, group=67, vs=[0, 0.17, 0.19, 0.5, 0.81, 0.83, 1])
        for s in (1, -1):
            t = np.arange(self.r(8, 16)) / self.r(8, 16) * TAU; G = np.array([[c + V(s * 0.066 + x, (r0 + g) * math.cos(a), (r0 + g) * math.sin(a)) for a in t] for x, g in ((-0.0135, 0.0), (-0.0125, 0.0058), (0.0125, 0.0058), (0.0135, 0.0))]); b.grid('rollstrap' + 'LR'[s < 0], Piece(G, flip=True), W(G), 'strap', CLOTH, group=68 + (s < 0), v=(0.25, 0.45))
            # over the shoulder, down the chest and back under the arm
            pts = [V(s * 0.080, 1.205, -0.112), V(s * 0.092, 1.288, -0.102), V(s * 0.102, 1.324, -0.044), V(s * 0.101, 1.312, 0.022)] + [torso_at(s * x, y, True, g) for x, y, g in ((0.092, 1.258, 0.0110), (0.085, 1.205, 0.0125), (0.084, 1.145, 0.0120), (0.093, 1.090, 0.0100), (0.112, 1.045, 0.0095))] + [torso_r(s * a, y, 0.0085) for a, y in ((1.55, 1.020), (2.05, 1.010))] + [V(s * 0.092, 1.005, -0.128)]
            n = self.r(12, 24); P = crom(pts, np.linspace(0, 1, n)); T = unit(np.gradient(P, axis=0)); o = P - np.stack([P[:, 0] * 0.45, np.minimum(P[:, 1], 1.21), np.full(n, -0.02)], 1); o = unit(o - T * (o * T).sum(1, keepdims=True)); S_ = np.cross(T, o); hw, th = 0.0155, 0.0052
            G = np.stack([P + S_ * hw - o * 0.001, P + S_ * hw * 0.92 + o * th, P - S_ * hw * 0.92 + o * th, P - S_ * hw - o * 0.001], 0); f = Piece(G, closed=False); q = np.cross(G[1, 2] - G[1, 1], G[2, 1] - G[1, 1]); f.flip = bool(np.dot(q, o[1]) < 0)
            y = G.reshape(-1, 3); wt = self.cloth_w(y); k = (ss(-0.075, -0.115, y[:, 2]))[:, None]; b.grid('strap' + 'LR'[s < 0], f, wt * (1 - k) + W(G) * k, 'strap', CLOTH, group=70 + (s < 0), us=np.linspace(0, 1, n), v=(0.5, 0.95))
            i = int(np.argmin(np.abs(P[:, 1] - 1.212) + (P[:, 2] < 0) * 9)); o_, c2 = o[i], P[i] + o[i] * 0.0065; up = -T[i]; sd = np.cross(up, o_); K = []; w, h, r = 0.0205, 0.0185, 0.0046
            for x, yy in ((w, h), (-w, h), (-w, -h), (w, -h)): q = c2 + sd * x + up * yy; out = unit(q - c2); K.append([q + out * r, q + o_ * r, q - out * r, q - o_ * r])
            G = np.array(K).transpose(1, 0, 2); G = np.concatenate([G, G[:1]]); q = np.cross(G[1, 1] - G[1, 0], G[2, 0] - G[1, 0]); b.grid('strapbuckle' + 'LR'[s < 0], Piece(G, flip=bool(np.dot(q, o_) < 0)), self.cloth_w(G), 'gold', GOLD, group=72 + (s < 0), v=(0.62, 0.8))


# what each chart gets of the 1024 atlas (width along u, height along v)
CHARTS = dict(head=(400, 290), shirt=(620, 240), shorts=(400, 270), hair=(300, 220), scalp=(120, 60), pack=(360, 180), neck=(220, 160), boot=(220, 140), boottop=(180, 70), sole=(180, 50), leg=(180, 200), arm=(120, 200), hand=(160, 130), sleeve=(200, 60), collar=(300, 60),
              scarf=(200, 160), belt=(300, 36), gold=(160, 100), rope=(30, 160), pouch=(200, 120), roll=(150, 130), strap=(260, 60), ear=(50, 50))

if __name__ == '__main__':
    for lod in ('phone', 'desktop'):
        h = Hero(lod); b = h.b; per = {}
        for t in b.pid: per[b.parts[t][0].rstrip('0123456789LR')] = per.get(b.parts[t][0].rstrip('0123456789LR'), 0) + 1
        print(lod, len(b.idx), 'tris', b.n, 'verts', 'atlas rows used', b.used, dict(sorted(per.items(), key=lambda q: -q[1])))
