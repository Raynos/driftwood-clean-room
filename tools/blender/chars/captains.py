"""captains.py: the two men at the end of a ship's story (V3, lane hero): Captain Scuttle (`captain`) and Dread Admiral Maw (`admiral`).

The pictures: docs/v3/art/cast/scuttle.jpg, maw.jpg. Their coats, hats and beards are the keeper's and the cutthroat's,
let out. Importing this adds them to CAST.
"""
import math

import numpy as np

import hero_sculpt as H
from cast import CAST, Fitch
from hero_sculpt import CLOTH, GOLD, SKIN, hp, rbox, rx, ry, rz
from mesh import Piece, TAU, V, chain, solid, ss, tube, unit
from pirates import LIT, Crew, Cutthroat, Deckhand, ragged


class Captain(Crew):
    collar, lapels, slv = Fitch.collar, Fitch.lapels, Fitch.slv
    tricorn = Cutthroat.tricorn

    def shirt(self): self.only(super().shirt, 'cuff')
    def arms(self): self.only(super().arms, 'band')

    def but(self, method, left):
        """run a garment and leave out all of one side (`left`: the left side's pieces)"""
        g = self.b.grid
        def pick(name, *a, **k): return None if name.endswith('L' if left else 'R') else g(name, *a, **k)
        self.b.grid = pick; method(); del self.b.grid

    def curls(self, rows, w, name='lock', r=1.0):
        """long hair that turns on itself: rows of (azimuth, how low it hangs, how far out, which way it turns, bone)"""
        for a, e, out, t, bone in rows:
            L = [(a, 20, 1.02), (a + 4 * t, 4, 1.24), (a - 4 * t, -10, 1.38), (a + 5 * t, e * 0.55 - 8, 1.38 + (out - 1.38) * 0.35), (a - 5 * t, e * 0.85, 1.38 + (out - 1.38) * 0.72), (a + 6 * t, e, out), (a + 20 * t, e + 5, out * 1.10), (a + 27 * t, e + 14, out * 1.06)]
            self.lock([(p, q, 1 + (s - 1) * r) for p, q, s in L], w, w * 0.50, bone, name=name, rows=self.r(9, 14), wide=0.45, sharp=2.0, k0=0.35)


# ------------------------------------------------------------------------------------------------- Captain Scuttle
class Scuttle(Captain):
    """a barrel on good boots: a hat, a hook of a nose, a mouth full of gold, and a claw where he sold a hand"""
    PARTS = 'head nose hair beard neck shirt slv collar lapels ruffle skirts arms hands claw breeches boots buckles waist sash scabbard tricorn plume earrings'
    FIT_Y = [(-1, -1), (0.09, 0.098), (0.30, 0.385), (0.468, 0.548), (0.845, 0.998), (0.971, 1.158), (1.12, 1.322), (1.322, 1.500), (1.36, 1.522), (1.424, 1.566), (3, 3.14)]
    GIRTH = [(0.0, 1.10, 1.06), (0.80, 1.12, 1.12), (0.971, 1.16, 1.24), (1.05, 1.22, 1.28), (1.12, 1.32, 1.28), (1.21, 1.38, 1.24), (1.32, 1.32, 1.12), (2, 1.25, 1.1)]
    HEAD, CHIN = (1.12, 0.98, 1.0), 1.560; ARM = (0.186, 1.486, 0.276, 0.246, 1.40, 1.24); LEG = (0.094, 0.118, 1.06, 1.14); COLLAR = 0.168; JAW = 0.17; APART = ('scab',)
    EXTRA = [('hairF', 'head', hp(-8, 40, 1.10), 'head'), ('hairL', 'head', hp(88, -10, 1.10), 'head'), ('hairR', 'head', hp(-88, -10, 1.10), 'head'), ('hairB', 'head', hp(180, -14, 1.10), 'head'), ('hat', 'head', V(0, 1.612, 0.0), 'head'), ('plume', 'hat', hp(66, 62, 1.70), 'head'),
             ('ropeA1', 'hips', V(0.092, 0.930, 0.110), 'trunk'), ('ropeA2', 'ropeA1', V(0.104, 0.800, 0.128), 'trunk')]
    FACE = dict(eye=(0.0385, 1.5290, 0.0225, 0.0138), mouth=(1.4500, 0.0430), browW=1.75, brow=0.0262, iris=(0x2c160a, 0x8c5a24), line=0x26120e, brows=0x1c1216, mark='grill')

    def nose(self):
        """a hook"""
        p = tube([V(0, 1.542, 0.086), V(0, 1.529, 0.108), V(0, 1.510, 0.130), V(0, 1.488, 0.142), V(0, 1.4700, 0.134), V(0, 1.4740, 0.098)], [0.0078, 0.0108, 0.0125, 0.0150, 0.0135, 0.0100], [0.0076, 0.0112, 0.0120, 0.0104, 0.0070, 0.0044], C=self.r(8, 11), up=(0, 0, 1), R=self.r(7, 12), n=2.1); self.b.grid('nose', p, solid(self.sk, p.P, 'head'), 'nose', SKIN, group=70, ink=0.55)

    def hair(self):
        """black curls to the shoulders, too good for him"""
        self.cap([(-180, -34), (-150, -32), (-118, -18), (-96, 4), (-76, 12), (-52, 28), (0, 40), (52, 28), (76, 12), (96, 4), (118, -18), (150, -32), (180, -34)], ((0, 0.98), (0.35, 1.0), (0.6, 1.10), (0.93, 1.05), (1, 0.95)))
        R = []
        for s, S in ((1, 'hairL'), (-1, 'hairR')): R += [(s * 62, -28, 1.62, -s, S), (s * 78, -42, 1.96, s, S), (s * 94, -36, 2.10, s, S), (s * 108, -48, 2.30, -s, S), (s * 124, -44, 2.32, s, S), (s * 140, -52, 2.52, -s, 'hairB'), (s * 156, -49, 2.42, s, 'hairB'), (s * 170, -56, 2.66, s, 'hairB')]
        self.curls(R, 0.042)
        for pts, w in (([(-22, 46, 1.02), (-42, 34, 1.17), (-60, 14, 1.24), (-66, -10, 1.28), (-58, -20, 1.36)], 0.032), ([(24, 46, 1.02), (44, 34, 1.17), (62, 12, 1.24), (68, -8, 1.28), (60, -18, 1.36)], 0.030)): self.lock(pts, w, w * 0.5, 'hairF', name='lock', rows=self.r(7, 10), wide=0.3, sharp=1.3, k0=0.5)

    def beard(self):
        for a, w in ((-11, 0.020), (0, 0.026), (11, 0.020)): self.lock([(a, -46, 1.00), (a, -53, 1.10), (a * 0.7, -60, 1.24), (a * 0.2, -65, 1.52)], w, 0.013, 'jaw', name='beard', rows=self.r(5, 8), wide=0.4, sharp=1.4, k0=0.6)
        for s in (1, -1): self.lock([(s * 0, -31.5, 1.04), (s * 13, -33.5, 1.24), (s * 27, -38, 1.38), (s * 41, -37, 1.52), (s * 50, -27, 1.63), (s * 48, -17, 1.67), (s * 41, -17, 1.63)], 0.0125, 0.0130, 'head', name='tash', rows=self.r(8, 13), wide=0.30, sharp=1.9, k0=0.9)

    def ruffle(self):
        """three falls of a shirt that was somebody else's"""
        n = self.r(11, 21); xs = np.linspace(-1, 1, n)
        for i, (y0, y1, w0, w1) in enumerate(((1.262, 1.180, 0.036, 0.070), (1.206, 1.118, 0.030, 0.062), (1.142, 1.050, 0.024, 0.050))):
            fold = np.cos(np.linspace(0, TAU * 3.5, n) + i); rows = []
            for k in (0.0, 0.4, 0.8, 1.0): rows.append([H.torso_at(x * (w0 + (w1 - w0) * k), y0 + (y1 - y0) * k - 0.012 * k * f - 0.010 * k * (1 - x * x), True, 0.010 + 0.013 * k + 0.0105 * k * f) for x, f in zip(xs, fold)])
            P = np.array(rows); back = P[::-1] - np.array([0, 0, 0.005]); P = np.concatenate([P, back]); self.b.grid(f'ruf{i}', Piece(P, closed=False, flip=bool(np.cross(P[0, 1] - P[0, 0], P[1, 0] - P[0, 0])[2] < 0)), solid(self.sk, P, 'chest') * 0.85 + solid(self.sk, P, 'spine') * 0.15, 'ruffle', CLOTH, group=80 + i, v=(i / 3 + 0.01, i / 3 + 0.32), vs=[0, 0.35, 0.75, 1, 1, 1, 1, 1])

    def skirts(self):
        """the keeper's coat, let out for a man who sweeps into rooms"""
        g = self.b.grid
        def wide(name, p, W, *a, **k): y = p.P[..., 1]; f = 1 + 0.24 * ss(0.95, 0.50, y); p.P[..., 0] *= f; p.P[..., 2] = np.where(p.P[..., 2] < 0, p.P[..., 2] * f, p.P[..., 2] * (1 + (f - 1) * 0.5)); return g(name, p, W, *a, **k)
        self.b.grid = wide; Fitch.skirts(self); del self.b.grid
    def hands(self): self.but(super().hands, True)

    def claw(self):
        """a crab's, boiled orange: the outer half is the hand, the inner is a thumb that shuts"""
        sk, b = self.sk, self.b; wr = sk.at('handL'); d = unit(wr - sk.at('foreL')); inw = V(-math.cos(sk.arm_out), -math.sin(sk.arm_out), 0); f = V(0, 0, 1); q = 1.28; at = lambda a, z, i=0.0: wr + (d * a + f * z + inw * i) * q; up = tuple(inw)
        p = tube([at(-0.034, 0), at(-0.012, 0), at(0.016, -0.002), at(0.050, -0.006), at(0.092, -0.022), at(0.136, -0.030), at(0.176, -0.016), at(0.202, 0.012)], np.array([0.019, 0.030, 0.050, 0.060, 0.044, 0.032, 0.020, 0.002]) * q, np.array([0.018, 0.026, 0.036, 0.040, 0.030, 0.022, 0.014, 0.002]) * q, C=self.r(9, 14), up=up, R=self.r(12, 20), n=2.3); b.grid('claw0', p, chain(sk, p.P, ['twistL', 'handL'], 0.014), 'claw', GOLD_SHELL, group=20, v=(0, 0.62))
        p = tube([at(0.046, 0.034), at(0.074, 0.050), at(0.110, 0.060), at(0.148, 0.054), at(0.180, 0.034)], np.array([0.018, 0.024, 0.021, 0.014, 0.002]) * q, np.array([0.020, 0.024, 0.019, 0.012, 0.002]) * q, C=self.r(8, 11), up=up, R=self.r(8, 13), n=2.2); b.grid('claw1', p, solid(sk, p.P, 'handL') * 0.35 + solid(sk, p.P, 'indexAL') * 0.65, 'claw', GOLD_SHELL, group=21, v=(0.64, 0.99))

    def breeches(self): self.trousers([(0.765, 0.0800, 0.088, 0.096), (0.690, 0.0820, 0.090, 0.092), (0.600, 0.0850, 0.094, 0.090), (0.520, 0.0860, 0.096, 0.092), (0.465, 0.0780, 0.088, 0.084), (0.430, 0.0580, 0.064, 0.064), (0.360, 0.0560, 0.062, 0.062), (0.270, 0.0500, 0.052, 0.058)])
    def buckles(self):
        for s, S in ((1, 'L'), (-1, 'R')):
            o = V(s * 0.100, 0.112, 0.074); n = unit(V(0, 0.80, 0.60)); u = V(1, 0, 0); v = np.cross(n, u); w, h, t = 0.036, 0.027, 0.0070
            path = [o + u * x + v * y for x, y in ((w, 0), (w, h), (0, h), (-w, h), (-w, 0), (-w, -h), (0, -h), (w, -h))]; G = np.array([[p + unit(p - o) * t * 1.3 * a + n * t * c for p in path] for a, c in ((1, 0), (0, 1.1), (-1, 0), (0, -1))]); G = np.concatenate([G, G[:1]]); self.b.grid('sole9' + S, Piece(G), self.boot_w(G, S), 'gold', GOLD, group=60 + (s > 0), v=(0.0, 0.2))

    def waist(self): self.strap_belt(((1.012, -0.002), (1.014, 0.0070), (1.000, 0.0125), (0.972, 0.0140), (0.930, 0.0130), (0.912, 0.0080), (0.914, -0.002)), a=0.1290, f=0.1020, bk=0.1020)
    def sash(self):
        k = rbox(V(0.086, 0.966, 0.103), (0.026, 0.024, 0.016), ry(34), 2.3, self.r(8, 10), 0.7, 'low'); self.b.grid('knot0', k, solid(self.sk, k.P, 'hips'), 'sash', CLOTH, group=52, v=(0, 0.08))
        self.strip('sashA', [(0.086, 0.965, 0.108), (0.096, 0.890, 0.124), (0.108, 0.780, 0.134), (0.104, 0.655, 0.138)], [0.016, 0.040, 0.050, 0.046], ['ropeA1', 'ropeA2'], 'sash', 53, up=(0.4, 0, 1), v=(0.10, 0.98))
    def scabbard(self): self.but(lambda: Cutthroat.scabbards(self), True)

    def plume(self):
        """an ostrich went without for this"""
        a = hp(58, 44, 1.42); path = [a, a + V(0.010, 0.080, -0.010), a + V(0.055, 0.142, -0.036), a + V(0.125, 0.158, -0.070), a + V(0.190, 0.112, -0.096), a + V(0.196, 0.052, -0.104)]
        for i, (k, w) in enumerate(((V(0, 0, 0), 0.044), (V(-0.010, 0.036, 0.022), 0.036), (V(0.006, -0.036, -0.020), 0.036), (V(0.026, 0.012, -0.040), 0.030))): self.strip(f'hat{2 + i}', [p + k * (j / 5) for j, p in enumerate(path)], [0.010, w * 1.2, w * 1.7, w * 1.8, w * 1.35, 0.004], ['plume'], 'plume', 122 + i, up=(-0.35, 0.6, 0.7), th=0.008, v=(0.25 * i, 0.25 * i + 0.245))

    earrings = Deckhand.earrings
    hoop = Fitch.hoop

    def tricorn(self): Cutthroat.tricorn(self, 1.25, 1.75, 1.30, 0.046)
    def charts(self):
        c = {k: H.CHARTS[k] for k in ('head', 'ear')}; c.update(shirt=(520, 200), hair=(240, 180), scalp=(70, 30), neck=(200, 130), arm=(60, 60), hand=(150, 100), slv=(170, 130), sleeve=(260, 90), lapel=(80, 130), coat=(540, 230), trousers=(300, 210), belt=(260, 50), gold=(110, 60), collar=(300, 80), ruffle=(160, 170), claw=(170, 200), sash=(90, 200), scab=(60, 110), crown=(200, 80), brim=(440, 150), plume=(100, 230), boot=(200, 130), boottop=(180, 70), sole=(150, 40), nose=(70, 70)); return c


GOLD_SHELL = CLOTH                       # a shell shines by its paint


# ---------------------------------------------------------------------------------------------- Dread Admiral Maw
class Maw(Captain):
    """seven heads of drowned admiral: shoulders like a bulkhead, a beard of foam, and Kit's shard in his breastplate"""
    PARTS = 'head nose hair beard neck shirt slv collar lapels epaulettes skirts arms hands breeches boots cuffs waist sash jewel tricorn badge'
    FIT_Y = [(-1, -1), (0.09, 0.104), (0.30, 0.425), (0.468, 0.600), (0.845, 1.080), (0.971, 1.252), (1.12, 1.440), (1.322, 1.640), (1.36, 1.664), (1.424, 1.704), (3, 3.28)]
    GIRTH = [(0.0, 1.20, 1.14), (0.80, 1.24, 1.16), (0.971, 1.26, 1.20), (1.05, 1.34, 1.24), (1.12, 1.58, 1.34), (1.21, 1.76, 1.38), (1.32, 1.72, 1.24), (2, 1.4, 1.2)]
    HEAD, CHIN = (1.08, 0.98, 1.0), 1.698; ARM = (0.244, 1.622, 0.316, 0.286, 1.52, 1.30); LEG = (0.104, 0.132, 1.24, 1.28); COLLAR = 0.302; JAW = 0.14; RAW = ('epa',)
    EXTRA = [('beard', 'head', V(0, 1.425, 0.070), 'head'), ('hairL', 'head', hp(96, -6, 1.06), 'head'), ('hairR', 'head', hp(-96, -6, 1.06), 'head'), ('hairB', 'head', hp(180, -10, 1.06), 'head'),
             ('ropeA1', 'hips', V(0.050, 0.930, 0.112), 'trunk'), ('ropeA2', 'ropeA1', V(0.062, 0.780, 0.132), 'trunk')]
    FACE = dict(eye=(0.0385, 1.5280, 0.0225, 0.0120), mouth=(1.4580, 0.0380), browW=1.9, brow=0.0245, iris=(0x1fb4c4, 0x9cf2f4), line=0x1c2440, brows=0xdcdcec, mark='glow')

    def nose(self): Fitch.nose(self)

    def hair(self):
        self.cap([(-180, -30), (-150, -28), (-118, -14), (-96, 6), (-76, 14), (-52, 30), (0, 42), (52, 30), (76, 14), (96, 6), (118, -14), (150, -28), (180, -30)], ((0, 0.98), (0.35, 1.0), (0.6, 1.06), (0.93, 1.05), (1, 0.95)))
        R = []
        for s, S in ((1, 'hairL'), (-1, 'hairR')): R += [(s * 70, -24, 1.80, s, S), (s * 88, -30, 2.10, s, S), (s * 104, -26, 2.24, s, S), (s * 122, -38, 2.26, s, S), (s * 142, -44, 2.24, s, 'hairB'), (s * 162, -48, 2.24, s, 'hairB')]
        self.curls([*R, (180, -52, 2.30, 1, 'hairB')], 0.044)

    def beard(self):
        """it moves when he does not"""
        L = self.lock; k = dict(rows=self.r(8, 12), wide=0.42, sharp=1.7, k0=0.3)
        for i, (a, r2) in enumerate(((-84, 1.45), (84, 1.45), (-66, 1.80), (66, 1.80), (-46, 2.05), (46, 2.00), (-27, 2.30), (27, 2.24), (-9, 2.48), (10, 2.36))):
            e0 = float(np.interp(abs(a), [0, 26, 46, 66, 84], [-50, -47, -38, -22, -4])); e2 = float(np.interp(abs(a), [0, 40, 84], [-64, -62, -48])); t = 1 if i % 4 < 2 else -1
            L([(a, e0, 0.98), (a * 0.99, e0 - 3, 1.18), (a * 0.94, (e0 + e2) / 2 - 2, 1.40), (a * 0.84 + 5 * t, e2, 1.40 + (r2 - 1.40) * 0.45), (a * 0.70 - 5 * t, e2 + 1, 1.40 + (r2 - 1.40) * 0.80), (a * 0.62 + 5 * t, e2 + 1, r2)], 0.042, 0.028, 'beard', name='beard', **k)
        for s in (1, -1): L([(s * 0, -35, 1.00), (s * 13, -38, 1.18), (s * 30, -42, 1.28), (s * 44, -47, 1.42), (s * 52, -48, 1.62), (s * 60, -42, 1.72)], 0.0230, 0.0190, 'beard', name='tash', rows=self.r(7, 11), wide=0.35, sharp=1.8, k0=0.9)

    def epaulettes(self):
        """a scallop on each shoulder (places as worn)"""
        sk, b = self.sk, self.b; n = 7 if not self.hi else 9
        for s, S in ((1, 'L'), (-1, 'R')):
            W = lambda P, S=S: solid(sk, P, 'clav' + S) * 0.5 + solid(sk, P, 'arm' + S) * 0.5; o = V(s * 0.262, 1.704, -0.014); k = rbox(o, (0.098, 0.025, 0.094), rz(-s * 17), 2.3, self.r(12, 18), 0.6, 'low'); b.grid('epa0' + S, k, W(k.P), 'silver', GOLD, group=84 + (s > 0), v=(0, 0.2))
            for i in range(n):
                t = math.radians(-104 + 208 * i / (n - 1)); u = V(s * math.cos(t), 0, math.sin(t)); q = o + V(u[0] * 0.080, -0.018 - 0.022 * abs(math.cos(t)), u[2] * 0.078); side = np.cross(u, [0, 1, 0]); p = tube([q, q + u * 0.028 + V(0, -0.028, 0), q + u * 0.044 + V(0, -0.078, 0), q + u * 0.044 + V(0, -0.128, 0)], [0.015, 0.024, 0.029, 0.013], [0.008, 0.010, 0.010, 0.006], C=self.r(5, 6), up=tuple(u), R=self.r(5, 6), n=1.9); del side
                b.grid(f'epa{i + 1}{S}', p, W(p.P), 'silver', GOLD, group=(160 if s > 0 else 172) + i, u=(i / n, (i + 0.94) / n), v=(0.24, 0.98))

    def skirts(self):
        """a greatcoat to the calf, its hem gone to the sea"""
        rows = [(0.990, 0.122, 0.098, 0.098, 0.50), (0.940, 0.134, 0.108, 0.112, 0.52), (0.860, 0.150, 0.118, 0.132, 0.52), (0.750, 0.168, 0.130, 0.152, 0.50), (0.620, 0.188, 0.142, 0.172, 0.47), (0.500, 0.206, 0.152, 0.188, 0.44), (0.400, 0.222, 0.160, 0.202, 0.42)]; n = self.r(17, 33); j = ragged(n, 71) * 0.150; j[0] = j[-1] = 0.110; P = []
        def arc(y, a, f, bk, g, d, drop=0.0): t = np.linspace(g, TAU - g, n); e = 2 / 2.15; w = 1 + 0.030 * np.sin(t * 8 + 0.5) * float(np.interp(y, [0.5, 0.93], [1, 0])); s_, c = np.sin(t), np.cos(t); return np.stack([(a * w - d) * np.sign(s_) * np.abs(s_) ** e, np.full(n, y) - drop, (np.where(c > 0, f, bk) * w - d) * np.sign(c) * np.abs(c) ** e], 1)
        for y, a, f, bk, g in rows: P.append(np.concatenate([arc(y, a, f, bk, g, 0.0), arc(y, a, f, bk, g + 0.012, 0.0085)[::-1]]))
        y, a, f, bk, g = rows[-1]; P.append(np.concatenate([arc(y, a + 0.012, f + 0.008, bk + 0.012, g, 0.003, j), arc(y, a + 0.012, f + 0.008, bk + 0.012, g + 0.012, 0.0055, j)[::-1]])); P = np.array(P); us = np.concatenate([np.linspace(0, 0.80, n), np.linspace(0.81, 0.99, n), [1.0]]); self.b.grid('coat', Piece(P), self.skirt_w(P), 'coat', CLOTH, group=77, us=us, vs=[0, 0.07, 0.18, 0.33, 0.51, 0.68, 0.82, 1.0])

    breeches = Fitch.breeches
    def boots(self): self.only(super().boots, 'none')
    def cuffs(self):
        """an iron ring at each ankle, silvered"""
        for s, S in ((1, 'L'), (-1, 'R')): p = self.ring(V(s * 0.100, 0.150, -0.014), V(0, 1, 0), [(-0.014, 0.046), (-0.013, 0.0600), (0.0, 0.0640), (0.013, 0.0600), (0.014, 0.046)], self.r(12, 18), 1.08); self.b.grid('sole9' + S, p, self.boot_w(p.P, S), 'silver', GOLD, group=62 + (s > 0), v=(0, 0.2))

    def waist(self): self.strap_belt(((1.016, -0.002), (1.018, 0.0070), (1.000, 0.0125), (0.972, 0.0140), (0.930, 0.0130), (0.908, 0.0080), (0.910, -0.002)), a=0.1290, f=0.1020, bk=0.1020)
    def sash(self):
        self.strip('sashA', [(0.046, 0.965, 0.112), (0.052, 0.890, 0.126), (0.064, 0.760, 0.140), (0.060, 0.560, 0.146)], [0.022, 0.040, 0.044, 0.040], ['ropeA1', 'ropeA2'], 'sash', 53, up=(0.2, 0, 1), v=(0.0, 0.6)); self.strip('sashB', [(0.030, 0.965, 0.112), (0.028, 0.880, 0.124), (0.026, 0.760, 0.132), (0.030, 0.650, 0.136)], [0.016, 0.028, 0.032, 0.030], ['ropeA1', 'ropeA2'], 'sash', 54, up=(0, 0, 1), v=(0.62, 0.98))

    def jewel(self):
        """the shard he will not give back, set in silver over the breastbone"""
        sk, b = self.sk, self.b; o = H.torso_at(0, 1.120, True, 0.004); d = unit(V(0, 0.10, 1)); C = self.r(14, 22); W = lambda P: solid(sk, P, 'chest')
        p = self.ring(o, d, [(-0.004, 0.0400), (0.007, 0.0435), (0.0125, 0.0375), (0.0100, 0.0300), (0.000, 0.0290)], C); b.grid('jew0', p, W(p.P), 'silver', GOLD, group=90, v=(0, 0.2)); p = self.ring(o, d, [(0.000, 0.0302), (0.012, 0.0258), (0.0200, 0.0156), (0.0225, 0.0005)], C); b.grid('jew1', p, W(p.P), 'glass', LIT, group=91, ink=0.0)

    def tricorn(self): Cutthroat.tricorn(self, 1.30, 1.95, 1.20, 0.060)

    def badge(self):
        """a kraken in silver on the front of the hat"""
        sk, b = self.sk, self.b; o = V(0, 1.612, H.HC[2]) + V(0, 0.116, 0.196); n = unit(V(0, -0.42, 1)); u = V(1, 0, 0); v = np.cross(n, u); W = lambda P: solid(sk, P, 'head'); at = lambda x, y, z=0.0: o + u * x + v * y + n * z
        k = rbox(at(0, 0.014, 0.004), (0.0165, 0.0215, 0.0125), rx(22), 2.1, self.r(8, 12), 0.6, 'low'); b.grid('hat8', k, W(k.P), 'silver', GOLD, group=130, v=(0, 0.2))
        for i, (x1, y1, x2, y2, x3, y3) in enumerate(((0.020, 0.004, 0.044, 0.014, 0.052, 0.030), (0.020, -0.010, 0.046, -0.010, 0.060, 0.006), (0.014, -0.022, 0.034, -0.032, 0.050, -0.022), (0.006, -0.026, 0.014, -0.044, 0.028, -0.048))):
            for s in (1, -1): p = tube([at(s * 0.006, -0.002, 0.004), at(s * x1, y1, 0.005), at(s * x2, y2, 0.004), at(s * x3, y3, 0.003)], [0.0056, 0.0052, 0.0040, 0.0012], C=self.r(4, 6), up=tuple(n), R=self.r(5, 9)); b.grid(f'hat{9 + i * 2 + (s > 0)}', p, W(p.P), 'silver', GOLD, group=131 + i * 2 + (s > 0), v=(0, 0.2))

    def charts(self):
        c = {k: H.CHARTS[k] for k in ('head', 'ear')}; c.update(shirt=(520, 220), hair=(260, 190), scalp=(70, 30), neck=(180, 110), arm=(60, 60), hand=(150, 110), slv=(170, 130), sleeve=(260, 90), lapel=(80, 130), coat=(620, 290), trousers=(270, 180), belt=(260, 50), silver=(260, 140), glass=(60, 40), collar=(300, 80), sash=(100, 230), crown=(200, 80), brim=(440, 170), boot=(200, 130), boottop=(180, 70), sole=(150, 40), nose=(70, 70)); return c


import captains_paint                                                # noqa: E402,F401

CAST.update(captain=Scuttle, admiral=Maw)
