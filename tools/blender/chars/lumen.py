"""lumen.py: Elder Lumen of the Glimmerfolk (V3, lane hero), and what the folk under the sea are made of.

The picture: docs/v3/art/cast/lumen.jpg. Skin like shallow water, fins for ears, a robe to the floor with a row of lamps
sewn round its hem, a mantle, a braid, and a staff with a light on it. Importing this adds them to CAST.
"""
import math

import numpy as np

import hero_sculpt as H
from cast import CAST, Nana
from hero_sculpt import CLOTH, GOLD, HAIR, SKIN, hp, rbox, ry
from mesh import Piece, TAU, V, chain, solid, ss, tube, unit
from pirates import LIT, Crew
from rig import DRAFT_BODY as D, Skeleton


GRIP = Skeleton(D).grip['R']; DOWN = V(-math.sin(math.radians(D['arm_out'])), -math.cos(math.radians(D['arm_out'])), 0)
STAFF = lambda z, q=0.0: GRIP + V(0, 0, z) + DOWN * q                      # a place on the staff: up it from the fist, and out ahead of him


class Glimmer(Crew):
    """what a Glimmerfolk has that nobody up here does"""
    def fins(self):
        """a long ear, and a gold sail under it on four ribs"""
        sk, b = self.sk, self.b; n = self.r(9, 17)
        for s, S in ((1, 'L'), (-1, 'R')):
            at = lambda x, y, z, s=s: V(s * x, y, z); top = [at(0.076, 1.534, 0.006), at(0.110, 1.546, 0.004), at(0.160, 1.556, -0.006), at(0.226, 1.568, -0.026)]
            p = tube(top, [0.017, 0.0175, 0.0120, 0.0010], [0.0080, 0.0070, 0.0050, 0.0010], C=self.r(6, 8), up=(0, 0.1, 1), R=self.r(6, 9), n=1.8); b.grid('fin0' + S, p, solid(sk, p.P, 'head'), 'lobe', SKIN, group=140 + (s > 0))
            t = np.linspace(0, 1, n); edge = np.array([np.array(top[0]) * (1 - q) + np.array(top[-1]) * q + V(0, 0.004 * math.sin(q * math.pi), -0.002) for q in t * 0.92 + 0.03])
            rib = np.abs(np.cos(t * math.pi * 3)); drop = np.interp(t, [0, 0.33, 0.66, 1], [0.074, 0.090, 0.062, 0.006]) * (0.76 + 0.24 * rib); out = np.interp(t, [0, 0.33, 0.66, 1], [0.000, 0.014, 0.020, 0.004])
            G = np.array([[e + V(s * o * k, -d * k, -0.010 * k) for e, d, o, q in zip(edge, drop, out, t)] for k in (0.0, 0.35, 0.7, 1.0)])
            for i, z in enumerate((0.0018, -0.0018)):
                P = G + V(0, 0, z); q = Piece(P, closed=False); m = np.cross(P[1, 1] - P[0, 1], P[0, 2] - P[0, 1]); q.flip = bool(np.sign(m[2]) == np.sign(z))
                b.grid(f'fin{1 + i}{S}', q, solid(sk, P, 'head'), 'fin', CLOTH, group=142 + i + 2 * (s > 0), ink=0.0)      # (two sheets this close: the back one's ink would cover the front)


class Lumen(Glimmer):
    """tall and unhurried: they have stood under a falling sea for a year and lit the lamps every evening"""
    PARTS = 'head fins hair beard neck shirt sleeves arms hands robe cape mantle brooch waist sash braid sandals staff'
    FIT_Y = [(-1, -1), (0.09, 0.092), (0.30, 0.365), (0.468, 0.548), (0.845, 1.000), (0.971, 1.150), (1.12, 1.300), (1.322, 1.452), (1.36, 1.476), (1.424, 1.532), (3, 3.108)]
    GIRTH = [(0.0, 1.0, 1.0), (0.80, 1.0, 1.0), (0.971, 0.98, 1.0), (1.12, 1.06, 1.05), (1.32, 1.06, 1.02), (2, 1.0, 1.0)]
    HEAD, CHIN = (1.05, 0.94, 0.98), 1.528; ARM = (0.146, 1.430, 0.278, 0.258, 1.0, 1.08); LEG = (0.090, 0.104, 0.96, 1.02); COLLAR = 0.130; RAW = ('pony',); APART = ('claw',)
    BRAID = [V(0, 1.610, -0.120), V(0, 1.545, -0.160), V(0, 1.470, -0.196), V(0, 1.390, -0.206), V(0, 1.300, -0.204), V(0, 1.215, -0.204), V(0, 1.140, -0.206)]
    LAMP = STAFF(0.455, 0.128)
    EXTRA = [('hairF', 'head', hp(-8, 50, 1.10), 'head'), ('hairL', 'head', hp(88, 10, 1.10), 'head'), ('hairR', 'head', hp(-88, 10, 1.10), 'head'), ('hairB', 'head', hp(180, 0, 1.10), 'head'), ('beard', 'head', V(0, 1.425, 0.070), 'head'),
             ('pony1', 'chest', BRAID[2], 'raw'), ('pony2', 'pony1', BRAID[4], 'raw'), ('pony3', 'pony2', BRAID[6], 'raw'), ('ropeA1', 'hips', V(0.034, 0.950, 0.130), 'trunk'), ('ropeA2', 'ropeA1', V(0.040, 0.790, 0.160), 'trunk'), ('lampS', 'handR', LAMP, 'claw')]
    FACE = dict(eye=(0.0392, 1.5275, 0.0268, 0.0225), mouth=(1.4620, 0.0330), browW=1.35, brow=0.0370, iris=(0x8a3f06, 0xffb52e), line=0x24404a, brows=0xf1e6e0)

    def fit(self, P, name, arm=None):
        if name.startswith('mantle'): x = np.abs(np.asarray(P)[..., 0]); return super().fit(P, 'mantle', ss(0.090, 0.165, x))
        return super().fit(P, name, arm)

    # ---- hair: thrown back off the brow in long waves, half of it caught in a braid
    def hair(self):
        self.cap([(-180, -30), (-150, -28), (-118, -14), (-96, 6), (-76, 16), (-52, 32), (-20, 43), (0, 46), (20, 43), (52, 32), (76, 16), (96, 6), (118, -14), (150, -28), (180, -30)], ((0, 1.17), (0.35, 1.17), (0.75, 1.12), (0.93, 1.05), (1, 0.95)))
        L = self.lock; big = dict(wide=0.32, sharp=1.5, k0=0.45, rows=self.r(9, 14)); fly = dict(wide=0.28, sharp=1.2, k0=0.30, rows=self.r(7, 11))
        for s, S in ((1, 'hairL'), (-1, 'hairR')):
            # from the parting up over the brow, down past the temple, and out in a flick
            L([(s * 2, 58, 1.08), (s * 16, 62, 1.42), (s * 42, 52, 1.52), (s * 66, 34, 1.52), (s * 84, 20, 1.60), (s * 98, 10, 1.92), (s * 106, 14, 2.30)], 0.050, 0.030, 'hairF', name='lock', **big)
            L([(s * 4, 50, 1.06), (s * 26, 50, 1.34), (s * 48, 36, 1.36), (s * 62, 16, 1.32), (s * 72, 0, 1.42), (s * 84, -2, 1.72)], 0.036, 0.022, 'hairF', name='lock', **big)
            L([(s * 10, 80, 1.10), (s * 48, 66, 1.48), (s * 80, 46, 1.54), (s * 102, 24, 1.60), (s * 112, 2, 1.80), (s * 114, -8, 2.18), (s * 120, -4, 2.46)], 0.056, 0.030, S, name='lock', **big)
            # long ones behind the fins, to the shoulder and over it
            L([(s * 62, 66, 1.10), (s * 100, 44, 1.42), (s * 116, 14, 1.50), (s * 112, -14, 1.50), (s * 108, -30, 1.96), (s * 100, -42, 2.14), (s * 100, -44, 2.62), (s * 110, -40, 2.92)], 0.052, 0.026, S, name='lock', **big)
            L([(s * 96, 56, 1.10), (s * 126, 34, 1.40), (s * 134, 2, 1.50), (s * 126, -26, 1.62), (s * 122, -36, 2.14), (s * 114, -46, 2.42), (s * 124, -44, 2.86)], 0.050, 0.026, S, name='lock', **big)
            # what the braid gathers
            L([(s * 124, 62, 1.10), (s * 148, 42, 1.42), (s * 160, 18, 1.46), (s * 170, -4, 1.44), (s * 177, -20, 1.50)], 0.056, 0.030, 'hairB', name='lock', **big); L([(s * 104, 24, 1.05), (s * 130, 14, 1.36), (s * 150, 2, 1.42), (s * 166, -12, 1.44), (s * 176, -26, 1.52)], 0.046, 0.026, 'hairB', name='lock', **big)
            # a thin one down before each fin
            L([(s * 58, 26, 1.04), (s * 66, 4, 1.24), (s * 63, -24, 1.28), (s * 55, -46, 1.52), (s * 52, -56, 1.96), (s * 58, -59, 2.30)], 0.0175, 0.011, 'hairF', name='lock', **fly)
        L([(180, 74, 1.10), (180, 46, 1.44), (180, 16, 1.48), (180, -12, 1.48)], 0.060, 0.032, 'hairB', name='lock', **big)
        L([(-6, 62, 1.12), (-22, 78, 1.54), (-70, 80, 1.72), (-104, 66, 1.80), (-112, 56, 2.02)], 0.030, 0.020, 'hairF', name='lock', **fly); L([(4, 66, 1.12), (24, 84, 1.56), (92, 78, 1.66), (118, 60, 1.72), (122, 52, 1.92)], 0.026, 0.018, 'hairF', name='lock', **fly)

    def braid(self):
        """thick, to the waist, a gold ring on it, and what is left let go"""
        sk, b = self.sk, self.b; B = self.BRAID; pt = lambda t: H.at_y([(0, *B[0]), *[(i, *B[i]) for i in range(1, 7)]], [t * 6]); at = lambda t: np.array([q[0] for q in pt(t)]); bones = ['head', 'chest', 'pony1', 'pony2', 'pony3']
        def W(P):
            y = np.asarray(P).reshape(-1, 3)[:, 1]; o = np.zeros((len(y), len(sk.names))); rest = np.ones(len(y))
            for i, (hi, lo) in enumerate(((1.590, 1.500), (1.490, 1.430), (1.340, 1.260), (1.175, 1.105))): t = ss(hi, lo, y); o[:, sk.index[bones[i]]] = rest * (1 - t); rest = rest * t
            o[:, sk.index['pony3']] = rest; return o
        n = 9
        for i in range(n):
            t = i / n; s = 1 if i % 2 else -1; w = 0.90 + 0.25 * math.sin(math.pi * min(1, t * 1.15)); c = at(t); d = at(min(1, t + 0.20)) - c
            p = tube([c + V(s * 0.040 * w, 0.004, 0.008), c + V(s * 0.034 * w, 0, -0.012) + d * 0.30, c + V(s * 0.006, 0, -0.020) + d * 0.72, c + V(-s * 0.026 * w, 0, -0.004) + d * 1.12], np.array([0.010, 0.030, 0.032, 0.008]) * w, np.array([0.010, 0.021, 0.020, 0.006]) * w, C=self.r(6, 8), up=(0, 0, -1), R=self.r(6, 9), n=1.8); b.grid(f'pony{i}', p, W(p.P), 'pony', HAIR, group=60 + i, u=(i % 3 / 3 + 0.005, i % 3 / 3 + 0.328))
        p = tube([at(0), at(0.35), at(0.7), at(1)], [0.036, 0.044, 0.042, 0.026], [0.024, 0.026, 0.024, 0.020], C=self.r(6, 8), up=(0, 0, -1), R=self.r(6, 9)); b.grid('pony19', p, W(p.P), 'pony', HAIR, group=69, u=(0.0, 0.33))
        o = B[6] + V(0, -0.012, 0); p = self.ring(o, V(0, -1, 0), [(-0.019, 0.022), (-0.018, 0.0320), (-0.010, 0.0350), (0, 0.0325), (0.010, 0.0350), (0.018, 0.0320), (0.019, 0.022)], self.r(9, 14)); b.grid('pony20', p, W(p.P), 'gold', GOLD, group=59, v=(0.0, 0.3))
        for i, (x, l, w) in enumerate(((0.0, 0.210, 0.030), (0.020, 0.165, 0.021), (-0.022, 0.150, 0.021))): p = tube([o + V(x * 0.3, -0.010, 0), o + V(x * 1.2, -0.055, -0.010), o + V(x * 1.7 - 0.012, -l * 0.62, -0.012), o + V(x * 1.5 + 0.022, -l, -0.002)], [0.014, w, w * 0.8, 0.0015], [0.012, 0.018, 0.013, 0.001], C=self.r(5, 7), up=(0, 0, -1), R=self.r(6, 10), n=1.8); b.grid(f'pony{21 + i}', p, solid(sk, p.P, 'pony3'), 'pony', HAIR, group=70 + i, u=(i / 3 + 0.005, i / 3 + 0.328))

    def beard(self):
        """off the end of the chin and nowhere else, to the breastbone"""
        L = self.lock; k = dict(wide=0.30, sharp=1.25, k0=0.25, rows=self.r(8, 13))
        L([(0, -46, 1.00), (0, -53, 1.22), (3, -59, 1.62), (-4, -62, 2.16), (4, -63, 2.70), (0, -64, 3.06)], 0.0270, 0.019, 'beard', name='beard', **k)
        for s, r2 in ((1, 2.20), (-1, 2.36)): L([(s * 13, -45, 1.00), (s * 12, -53, 1.20), (s * 7, -60, 1.60), (s * 9, -62, 1.92), (s * 5, -63, r2)], 0.0165, 0.013, 'beard', name='beard', **k)

    # ---- clothes
    def shirt(self): self.only(super().shirt, 'cuff')
    def arms(self): self.only(super().arms, 'band')

    def sleeves(self):
        """wide enough to keep a lamp in: they hang from the underside of the arm when it comes up"""
        sk, b = self.sk, self.b; C = self.r(12, 22); th = np.arange(C) / C * TAU; low = (1 - np.cos(th)) / 2                    # 1 at the back, which is below when the arm is raised
        prof = [(0.120, 0.0540, 0.0), (0.165, 0.0600, 0.004), (0.215, 0.0620, 0.012), (0.270, 0.0660, 0.032), (0.330, 0.0720, 0.062), (0.385, 0.0790, 0.092), (0.420, 0.0830, 0.108), (0.419, 0.0790, 0.104), (0.360, 0.0700, 0.074), (0.290, 0.0600, 0.036)]
        for s, S in ((1, 'L'), (-1, 'R')):
            sh, d = sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)); up = V(0, 0, 1); sd = np.cross(d, up); P = []
            for i, (a, r, g) in enumerate(prof): e = 0.075 * low ** 1.5 * ss(0.30, 0.42, a); P.append([sh + d * (a + e[j]) + (sd * math.sin(t) * (r + g * 0.12) + up * math.cos(t) * r - up * g * low[j] ** 1.6) for j, t in enumerate(th)])
            P = np.array(P); b.grid('slv' + S, Piece(P, flip=self.outward(P[:7], sh, d)), chain(sk, P, ['arm' + S, 'fore' + S, 'twist' + S], [0.045, 0.05]), 'slv', CLOTH, group=7 if s > 0 else 8, vs=[0, 0.12, 0.25, 0.40, 0.57, 0.73, 0.84, 0.86, 0.93, 1.0])

    ROBE = [(0.992, 0.122, 0.098, 0.098), (0.950, 0.132, 0.108, 0.108), (0.880, 0.147, 0.122, 0.126), (0.750, 0.166, 0.139, 0.147), (0.600, 0.186, 0.156, 0.165), (0.450, 0.206, 0.172, 0.183), (0.300, 0.225, 0.187, 0.201), (0.165, 0.242, 0.200, 0.217), (0.140, 0.245, 0.203, 0.220)]
    def robe_w(self, P):
        """to the floor, so the hem has to go where the feet go"""
        sk = self.sk; P = np.asarray(P, float).reshape(-1, 3); W = np.zeros((len(P), len(sk.names))); side = ss(-0.090, 0.090, P[:, 0]); k = ss(0.95, 0.70, P[:, 1]) * 0.90; sh = ss(0.54, 0.24, P[:, 1]) * 0.80; W[:, sk.index['hips']] = 1 - k
        for S, s in (('L', side), ('R', 1 - side)): W[:, sk.index['leg' + S]] = k * s * (1 - sh); W[:, sk.index['shin' + S]] = k * s * sh
        return W

    def robe(self):
        rows = [*self.ROBE, (0.136, 0.236, 0.194, 0.211), (0.220, 0.222, 0.182, 0.198)]; C = self.r(22, 40); th = np.arange(C) / C * TAU; e = 2 / 2.15; P = []
        for y, a, f, bk in rows: s, c = np.sin(th), np.cos(th); w = 1 + (0.022 * np.sin(th * 9 + 0.4) + 0.010 * np.sin(th * 5 + 2)) * float(ss(0.95, 0.35, y)); P.append(np.stack([a * w * np.sign(s) * np.abs(s) ** e, np.full(C, y) + 0.010 * float(y < 0.2) * np.cos(th * 9 + 0.4), np.where(c > 0, f, bk) * w * np.sign(c) * np.abs(c) ** e], 1))
        P = np.array(P); self.b.grid('robe', Piece(P, flip=False), self.robe_w(P), 'robe', CLOTH, group=6, vs=[0, 0.045, 0.125, 0.275, 0.445, 0.615, 0.785, 0.938, 0.966, 0.972, 1.0])

    def cape(self):
        """down his back from under the mantle, nearly to the knee, its hem a shallow curve"""
        sk = self.sk; n = self.r(11, 19); xs = np.linspace(-1, 1, n); rows = [(1.240, 0.130, 0.122), (1.120, 0.150, 0.132), (1.000, 0.164, 0.140), (0.880, 0.176, 0.152), (0.760, 0.188, 0.166), (0.640, 0.200, 0.180), (0.560, 0.208, 0.190)]
        def sheet(g, k): return [[V(x * w * k, y - 0.085 * (1 - x * x) * ss(1.0, 0.56, y), -(z + g) * math.sqrt(max(0.0, 1 - (x * 0.80) ** 2)) * (1 + 0.035 * math.sin(x * 9) * float(ss(1.1, 0.7, y)))) for x in xs] for y, w, z in rows]
        out, inn = sheet(0.010, 1.0), sheet(0.004, 0.985); P = np.array(out + inn[::-1]); y = P.reshape(-1, 3)[:, 1]; t = ss(0.93, 1.04, y)[:, None]; W = self.robe_w(P) * (1 - t) + (chain(sk, P, ['hips', 'spine', 'chest'], [0.045, 0.06])) * t
        self.b.grid('cape', Piece(P, closed=False), W, 'cape', CLOTH, group=78, vs=[0, 0.15, 0.32, 0.50, 0.68, 0.87, 0.97, 1, 1, 1, 1, 1, 1, 1])

    def mantle_w(self, P):
        """it lies on the arms only out where they are: the front of it stays on the chest when they come down"""
        sk = self.sk; P = np.asarray(P, float).reshape(-1, 3); W = chain(sk, P, ['hips', 'spine', 'chest'], [0.045, 0.06]); W[:, sk.index['chest']] += W[:, sk.index['hips']] + W[:, sk.index['spine']]; W[:, sk.index['hips']] = W[:, sk.index['spine']] = 0
        for s, S in ((1, 'L'), (-1, 'R')): x = P[:, 0] * s; t = ss(0.080, 0.310, x); cl = ss(0.05, 0.14, x) * 0.55 * (1 - t); W *= (1 - t - cl)[:, None]; W[:, sk.index['arm' + S]] += t; W[:, sk.index['clav' + S]] += cl
        return W

    def mantle(self):
        """a hood nobody has put up in years, and the short cloak it belongs to: over both arms, longer on his left"""
        side = [(0.062, 1.312), (0.080, 1.346), (0.108, 1.350), (0.130, 1.322), (0.178, 1.300), (0.240, 1.248), (0.292, 1.200), (0.306, 1.176)]; front = [(0.050, 1.240), (0.086, 1.256), (0.118, 1.240), (0.119, 1.212), (0.126, 1.190), (0.134, 1.150), (0.140, 1.108), (0.142, 1.092)]; back = [(0.070, 1.318), (0.098, 1.360), (0.138, 1.346), (0.142, 1.296), (0.138, 1.262), (0.146, 1.190), (0.152, 1.120), (0.154, 1.096)]
        C = self.r(24, 44); th = np.arange(C) / C * TAU; e = 2 / 2.3; P = []
        for k in range(8):
            row = []
            for t in th:
                s, c = math.sin(t), math.cos(t); z, y1 = (front if c > 0 else back)[k]; w = abs(c) ** 1.5; dg = math.degrees(math.atan2(s, c)); hem = float(np.interp(k, [3, 7], [0, 1]))
                row.append(V(side[k][0] * math.copysign(abs(s) ** e, s), side[k][1] * (1 - w) + y1 * w - 0.052 * hem * math.exp(-((dg - 34) / 26) ** 2) + 0.030 * hem * math.exp(-((dg + 30) / 24) ** 2), z * math.copysign(abs(c) ** e, c) * (1 + 0.020 * hem * math.sin(t * 11))))
            P.append(row)
        P = np.array(P); inner = P[[7, 5]] * V(0.955, 1, 0.915) + V(0, 0.006, 0); P = np.concatenate([P, inner]); self.b.grid('mantle', Piece(P), self.mantle_w(P), 'mantle', CLOTH, group=79, vs=[0, 0.12, 0.25, 0.37, 0.49, 0.70, 0.89, 0.95, 0.97, 1.0])

    def brooch(self):
        sk, b = self.sk, self.b; o = V(-0.050, 1.232, 0.124); d = unit(V(-0.28, 0.15, 1)); C = self.r(10, 18); W = lambda P: solid(sk, P, 'chest')
        p = self.ring(o, d, [(-0.006, 0.0240), (0.004, 0.0265), (0.0090, 0.0225), (0.0070, 0.0165), (0.0120, 0.0125), (0.0150, 0.0005)], C); b.grid('jew0', p, W(p.P), 'gold', GOLD, group=90, v=(0.32, 0.6))
        for i in range(6): a = i * TAU / 6; u = unit(np.cross([0, 1, 0], d)); v = np.cross(d, u); q = o + (u * math.sin(a) + v * math.cos(a)) * 0.0265 + d * 0.002; k = rbox(q, (0.0082, 0.0082, 0.0052), None, 2.0, 6, 0.8, 'low'); b.grid(f'jew{1 + i}', k, W(k.P), 'gold', GOLD, group=91 + i, v=(0.32, 0.5))
        for i, (x, l) in enumerate(((-0.010, 0.080), (0.004, 0.098))): self.strip(f'jew{8 + i}', [o + V(x * 0.4, -0.016, 0.0), o + V(x, -0.050, 0.010), o + V(x * 1.5, -l, 0.016)], [0.005, 0.0055, 0.0095], ['chest'], 'sash', 98 + i, up=(0, 0.1, 1), v=(0.90, 0.99))

    def waist(self):
        self.strap_belt(((1.034, -0.002), (1.036, 0.0080), (1.022, 0.0140), (0.990, 0.0160), (0.950, 0.0150), (0.922, 0.0100), (0.922, -0.002)), a=0.1290, f=0.1060, bk=0.1040)

    def sash(self):
        """two yards of yellow silk in a soft knot, its ends weighted with tassels"""
        sk, b = self.sk, self.b; o = V(0.032, 0.978, 0.128); k = rbox(o, (0.030, 0.028, 0.018), ry(12), 2.3, self.r(8, 12), 0.7, 'low'); b.grid('knot0', k, solid(sk, k.P, 'hips'), 'sash', CLOTH, group=52, v=(0, 0.07)); B = ['ropeA1', 'ropeA2']
        for i, (x, l, w) in enumerate(((0.052, 0.330, 0.030), (0.010, 0.235, 0.026))):
            q = [o + V((x - 0.032) * 0.5, -0.012, 0.006), V(x, 0.880, 0.150), V(x + 0.010, 0.960 - l * 0.72, 0.170), V(x + 0.006, 0.960 - l, 0.180)]; self.strip(f'sash{i}', q, [0.014, w, w * 1.15, w * 1.05], B, 'sash', 53 + i, up=(0.2, 0, 1), v=(0.10 + 0.40 * i, 0.48 + 0.40 * i)); e = q[-1]
            p = tube([e + V(0, 0.010, 0), e + V(0, -0.012, 0.001), e + V(0, -0.020, 0.001), e + V(0, -0.070, 0.004)], [0.010, 0.0125, 0.0085, 0.0165], [0.010, 0.0125, 0.0085, 0.0145], C=self.r(6, 9), up=(0, 0, 1), R=self.r(7, 11)); b.grid(f'sash{2 + i}', p, chain(sk, p.P, B, 0.02), 'sash', CLOTH, group=55 + i, v=(0.90, 0.99))

    sandals, bare = Nana.sandals, Nana.bare

    # ---- the staff, in his right hand for good; the light on it swings
    def staff(self):
        sk, b = self.sk, self.b; W = lambda P: solid(sk, P, 'handR'); r = np.random.default_rng(27); S = STAFF; n = self.r(12, 24)
        pts = [S(-1.120), S(-0.900, 0.005), S(-0.640, -0.005), S(-0.380, 0.005), S(-0.120, -0.001), S(0.080, 0.0), S(0.260, -0.006), S(0.390, -0.028), S(0.480, -0.030), S(0.545, 0.004), S(0.575, 0.060), S(0.560, 0.112), S(0.528, 0.132)]; rad = np.array([0.0110, 0.0125, 0.0135, 0.0150, 0.0135, 0.0140, 0.0170, 0.0205, 0.0215, 0.0195, 0.0175, 0.0150, 0.0100]); up = tuple(np.cross(V(0, 0, 1), DOWN))
        p = tube(pts, rad, rad * 0.92, C=self.r(6, 9), up=up, R=n, n=2.2); g = r.uniform(-1, 1, p.P.shape[:2]); p.P = p.path[:, None] + (p.P - p.path[:, None]) * (1 + 0.13 * g)[..., None]; b.grid('claw0', p, W(p.P), 'wood', CLOTH, group=150)
        p = tube([S(0.300, -0.012), S(0.350, 0.028), S(0.420, 0.036), S(0.500, 0.012), S(0.545, 0.010)], [0.004, 0.0095, 0.0085, 0.0095, 0.003], C=self.r(5, 7), up=up, R=self.r(6, 10)); b.grid('claw1', p, W(p.P), 'wood', CLOTH, group=151, u=(0, 0.6), v=(0.6, 0.95))
        for i, (z, q, rr) in enumerate(((0.335, -0.016, 0.0225), (0.500, -0.026, 0.0235))): p = self.ring(S(z, q), V(0, 0, 1), [(-0.012, rr * 0.8), (-0.011, rr), (0, rr * 1.07), (0.011, rr), (0.012, rr * 0.8)], self.r(7, 11)); b.grid(f'claw{2 + i}', p, W(p.P), 'gold', GOLD, group=152 + i, v=(0.0, 0.3))
        # the lantern hangs straight down as drawn: its spring keeps it so whatever the staff does
        o = self.LAMP; L = lambda P: solid(sk, P, 'lampS'); C = self.r(9, 16); th = np.arange(C) / C * TAU; turn = lambda prof: np.array([[o + V(q * math.sin(t), y, q * math.cos(t)) for t in th] for y, q in prof])
        for i, (prof, chart, mark, v) in enumerate((([(-0.034, 0.001), (-0.034, 0.0120), (-0.044, 0.0150), (-0.052, 0.0300), (-0.060, 0.0330), (-0.062, 0.0200)], 'gold', GOLD, (0, 0.3)), ([(-0.058, 0.0240), (-0.072, 0.0395), (-0.092, 0.0465), (-0.112, 0.0440), (-0.132, 0.0300), (-0.138, 0.0180)], 'glass', LIT, (0, 1)), ([(-0.128, 0.0320), (-0.134, 0.0330), (-0.144, 0.0200), (-0.152, 0.0110), (-0.158, 0.0060), (-0.166, 0.0085), (-0.174, 0.0050), (-0.226, 0.0125), (-0.227, 0.001)], 'gold', GOLD, (0.6, 1)))): P = turn(prof); b.grid(f'claw{4 + i}', Piece(P, flip=True), L(P), chart, mark, group=154 + i, ink=0.0 if chart == 'glass' else 1.0, v=v)
        for i in range(5 if self.hi else 4):
            a = i * TAU / (5 if self.hi else 4); f = lambda q, y, t, a=a: o + V(q * math.sin(a + t), y, q * math.cos(a + t)); p = tube([f(0.030, -0.060, 0.0), f(0.0475, -0.082, 0.25), f(0.0480, -0.106, 0.55), f(0.031, -0.133, 0.85)], 0.0030, C=4, up=(0, 1, 0.1), R=self.r(4, 7)); b.grid(f'claw{10 + i}', p, L(p.P), 'gold', GOLD, group=160 + i, v=(0.3, 0.4))
        for i, y in enumerate((-0.012, -0.030)): self.link(f'claw{16 + i}', o + V(0, y + 0.012, 0), 0.0125, 0.0030, i, 166 + i)

    def link(self, name, o, r, t, k, group):
        """one ring of a chain, turned from the one before"""
        n = V(1, 0, 0) if k else V(0, 0, 1); u = np.cross([0, 1, 0], n); C = self.r(7, 12); G = np.array([[o + (u * math.sin(a) + V(0, 1, 0) * math.cos(a)) * (r + t * math.cos(q)) + n * t * math.sin(q) for a in np.arange(C) / C * TAU] for q in np.linspace(0, TAU, 5)]); self.b.grid(name, Piece(G), solid(self.sk, G, 'lampS'), 'gold', GOLD, group=group, v=(0.6, 0.8))

    def charts(self):
        c = {k: H.CHARTS[k] for k in ('head', 'ear', 'hand')}; c.update(shirt=(240, 90), hair=(270, 200), scalp=(70, 30), pony=(200, 130), neck=(180, 120), arm=(80, 90), lobe=(60, 40), fin=(110, 80), slv=(270, 160), robe=(620, 290), cape=(250, 210), mantle=(560, 150), belt=(260, 60), sash=(100, 190), foot=(120, 80), sole=(120, 40), strap=(90, 40), wood=(60, 210), gold=(110, 70), glass=(60, 40)); return c


import lumen_paint                                                   # noqa: E402,F401

CAST.update(lumen=Lumen)
