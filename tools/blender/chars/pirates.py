"""pirates.py: the people Kit fights (V3, lane hero): the same drawing as the cast (cast.py), in worse company.

The pictures: docs/v3/art/cast/deckhand.jpg, cutthroat.jpg, sailor.jpg. A figure is named for the look the game's data
gives it (render/models/looks.ts): the lost sailor of the ghost tide is `ghost`. Importing this adds them to CAST.
"""
import math

import numpy as np

import hero_sculpt as H
from cast import CAST, Figure, Fitch
from hero_sculpt import CLOTH, GOLD, HAIR, SKIN, hp, rbox, ry
from mesh import Piece, TAU, V, chain, solid, ss, tube, unit
from rig import DRAFT_BODY as D


LIT = (0, 1, 0, 1)                       # hair and gold at once: light of its own (charMat.ts)


def ragged(n, seed):
    """0..1 round a torn edge: long points and short ones"""
    r = np.random.default_rng(seed); a = r.uniform(0.0, 0.22, n); i = 0
    while i < n - 1: a[i] = r.uniform(0.45, 1.0); a[i + 1] = max(a[i + 1], a[i] * r.uniform(0.2, 0.75)); i += int(r.integers(2, 5))
    return a


class Crew(Figure):
    """what they share: torn cloth, strips on springs, a sleeve that is an arm"""
    hoop = Fitch.hoop
    BARE_ARMS = SHOES = False
    JAW = 0.0                               # how much wider the jaw's corners are than Kit's

    def fit(self, P, name, arm=None):
        if name.startswith('boot') and self.SHOES: P = np.array(P, float); y = P[..., 1]; P[..., 1] = np.where(y > 0.100, 0.100 + (y - 0.100) * 0.22, y)      # a shaft pressed down to a shoe
        if name.startswith('leg') and self.SHOES: P = np.array(P, float); lo = P[..., 1].min(); y = P[..., 1]; t = np.clip((0.32 - y) / (0.32 - lo), 0, 1); k = (1 - 0.16 * t); s = np.sign(P[..., 0]); P[..., 0] = s * (0.0985 + (np.abs(P[..., 0]) - 0.0985) * k); P[..., 2] = -0.012 + (P[..., 2] + 0.012) * k; P[..., 1] = np.where(y < 0.32, 0.32 - t * (0.32 - 0.084), y)
        if name == 'head' and self.JAW: P = np.array(P, float); y = P[..., 1]; f = np.interp(P[..., 2], [-0.04, 0.01], [0, 1]); P[..., 0] *= 1 + self.JAW * f * np.interp(y, [1.425, 1.440, 1.462, 1.490, 1.525], [1.7, 1.55, 1.0, 0.55, 0.0])
        q = super().fit(P, name, arm)
        if name == 'shirt' and self.BARE_ARMS:      # no sleeve: the cloth cage's own arm closes in to a shoulder and the top of an arm
            sx, sy = self.ARM[:2]; s = np.where(q[..., 0] < 0, -1.0, 1.0); t = math.radians(D['arm_out']); d = np.stack([s * math.sin(t), np.full(s.shape, -math.cos(t)), 0 * s], -1); o = np.stack([s * sx, np.full(s.shape, sy), np.full(s.shape, D['shoulder_z'])], -1)
            v = q - o; a = (v * d).sum(-1); r = v - d * a[..., None]; k = np.interp(a, [0.0, 0.05, 0.11, 0.165], [1.0, 0.92, 0.80, 0.70]); w = ss(0.45, 0.95, np.asarray(arm)); q = o + d * a[..., None] + r * (1 + (k - 1) * w)[..., None]
        return q

    def skirt_w(self, P):
        """a fighter's coat keeps closer to his thighs than a keeper's: he lunges in it"""
        sk = self.sk; P = np.asarray(P, float).reshape(-1, 3); W = np.zeros((len(P), len(sk.names))); side = ss(-0.075, 0.075, P[:, 0]); k = ss(0.95, 0.76, P[:, 1]) * 0.94; sh = ss(0.54, 0.38, P[:, 1]) * 0.24
        W[:, sk.index['hips']] = 1 - k
        for S, s in (('L', side), ('R', 1 - side)): W[:, sk.index['leg' + S]] = k * s * (1 - sh); W[:, sk.index['shin' + S]] = k * s * sh
        return W

    def rag(self, name, top, bot, depth, seed, chart, W, C, thick=0.004, group=None):
        """a torn strip of cloth round something: `top(t, in)` and `bot(t, in, down)` give places by angle; its points hang up to `depth` further"""
        th = np.arange(C) / C * TAU; j = ragged(C, seed); P = np.array([[top(t, 0.0) for t in th], [bot(t, 0.0, 0.0) for t in th], [bot(t, 0.0, depth * q) for t, q in zip(th, j)], [bot(t, thick, depth * q) for t, q in zip(th, j)], [top(t, thick) for t in th]])
        self.b.grid(name, Piece(P), W(P), chart, CLOTH, group=group, vs=[0, 0.45, 0.93, 1.0, 1.0])

    def leg_rag(self, y, r, depth, seed, chart='rag', rise=0.05):
        """the torn end of a trouser leg"""
        for s, S in ((1, 'L'), (-1, 'R')):
            at = lambda y_, r_, s=s: lambda t, k, d=0.0: V(s * (0.0975 + (r_ - k) * math.sin(t)), y_ - d, -0.004 + (r_ - k) * 1.04 * math.cos(t)); self.rag('hem' + S, at(y + rise, r * 0.930), at(y, r * 1.03), depth, seed + (s > 0), chart, self.trouser_w, self.r(12, 22), group=46 if s > 0 else 47)

    def arm_rag(self, name, a0, a1, r0, r1, depth, seed, chart='sleeve', W=None):
        """a torn end round an arm: from `a0` to `a1` along it"""
        sk = self.sk
        for s, S in ((1, 'L'), (-1, 'R')):
            sh, d = sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)); up = unit(V(0, 0, 1) - d * d[2]); sd = np.cross(d, up); at = lambda a, r, sh=sh, d=d, up=up, sd=sd: lambda t, k, e=0.0: sh + d * (a + e) + (sd * math.sin(t) + up * math.cos(t)) * (r - k)
            self.rag(name + S, at(a0, r0), at(a1, r1), depth, seed + (s > 0), chart, W or (lambda P, S=S: chain(sk, P, ['arm' + S, 'fore' + S, 'twist' + S], [0.045, 0.05])), self.r(10, 20), group=7 if s > 0 else 8)

    def strip(self, name, path, w, bones, chart, group, up=(0, 0.2, 1), v=(0, 1), th=0.0045, blend=0.02, mark=CLOTH, twist=0.0):
        """a flat strip hanging along `path`, on a chain of springs"""
        p = tube([V(*q) for q in path], w, np.full(len(w), th), C=self.r(4, 6), up=up, R=self.r(6, 10), n=1.7, twist=twist); self.b.grid(name, p, chain(self.sk, p.P, bones, blend) if len(bones) > 1 else solid(self.sk, p.P, bones[0]), chart, mark, group=group, v=v)


# ----------------------------------------------------------------------------------------------- the bilge deckhand
class Deckhand(Crew):
    """wiry, long in the arm, a sneer with one gold tooth in it: there are many of him"""
    PARTS = 'head nose bandana neck shirt fray collar arms hands slacks shins boots waist sash earrings'
    FIT_Y = [(-1, -1), (0.09, 0.095), (0.30, 0.345), (0.468, 0.535), (0.845, 0.985), (0.971, 1.138), (1.12, 1.285), (1.322, 1.448), (1.36, 1.468), (1.424, 1.505), (3, 3.08)]
    GIRTH = [(0.0, 1.04, 1.02), (0.80, 1.04, 1.02), (0.90, 0.98, 0.98), (0.971, 0.96, 0.99), (1.05, 0.99, 0.98), (1.12, 1.06, 0.92), (1.21, 1.14, 0.90), (1.32, 1.12, 1.0), (2, 1.1, 1.0)]
    HEAD, CHIN = (1.04, 0.96, 1.0), 1.500; ARM = (0.156, 1.432, 0.272, 0.248, 1.14, 1.12); LEG = (0.092, 0.112, 1.10, 1.08); COLLAR = 0.128; BARE_ARMS = SHOES = True; JAW = 0.13
    K = hp(172, -16, 1.17)
    EXTRA = [('ribbonA1', 'head', K + V(0.045, -0.020, -0.034), 'head'), ('ribbonA2', 'ribbonA1', K + V(0.120, -0.080, -0.056), 'head'), ('ribbonB1', 'head', K + V(0.012, -0.056, -0.030), 'head'), ('ribbonB2', 'ribbonB1', K + V(0.030, -0.136, -0.040), 'head'),
             ('ropeA1', 'hips', V(-0.094, 0.930, 0.092), 'trunk'), ('ropeA2', 'ropeA1', V(-0.104, 0.800, 0.112), 'trunk'), ('ropeB1', 'hips', V(-0.122, 0.930, 0.066), 'trunk'), ('ropeB2', 'ropeB1', V(-0.140, 0.840, 0.074), 'trunk')]
    FACE = dict(eye=(0.0385, 1.5265, 0.0230, 0.0142), mouth=(1.4600, 0.0430), browW=1.65, brow=0.0250, iris=(0x2c160c, 0x8a5a2c), line=0x2e140c, brows=0x24120c, mark='gold')

    def nose(self):
        """broken once, and set by himself"""
        p = tube([V(0.001, 1.538, 0.088), V(0.004, 1.524, 0.103), V(0.004, 1.511, 0.112), V(-0.001, 1.497, 0.1155), V(-0.001, 1.487, 0.110), V(0, 1.486, 0.092)], [0.0060, 0.0082, 0.0106, 0.0128, 0.0130, 0.0090], [0.0055, 0.0080, 0.0084, 0.0074, 0.0056, 0.0036], C=self.r(7, 10), up=(0, 0, 1), R=self.r(7, 11), n=2.1); self.b.grid('nose', p, solid(self.sk, p.P, 'head'), 'nose', SKIN, group=70, ink=0.5)

    def bandana(self):
        """tied tight over a shaved head; two ends that fly behind"""
        C = self.r(16, 26); az = np.arange(C) / C * 360 - 180; lo = np.interp(np.abs(az), [0, 40, 75, 100, 130, 180], [31, 28, 17, 6, -8, -18]); rows = [(0.00, 1.02), (0.01, 1.075), (0.10, 1.092), (0.26, 1.090), (0.46, 1.080), (0.68, 1.068), (0.88, 1.060), (0.995, 1.058)]; rows = rows if self.hi else [rows[k] for k in (0, 1, 3, 4, 5, 7)]
        P = np.array([[hp(a, l + (90 - l) * t, r + 0.012 * math.sin(math.radians(a * 5)) * (0.05 < t < 0.6)) for a, l in zip(az, lo)] for t, r in rows]); self.b.grid('cap', Piece(P, flip=True), solid(self.sk, P, 'head'), 'bandana', CLOTH, group=71)
        K = self.K; k = rbox(K, (0.0180, 0.0165, 0.0135), ry(-8), 2.4, self.r(8, 10), 0.7, 'low'); self.b.grid('cap1', k, solid(self.sk, k.P, 'head'), 'ribbon', CLOTH, group=72, v=(0, 0.1))
        self.strip('cap2', [K, K + V(0.045, -0.014, -0.034), K + V(0.098, -0.050, -0.052), K + V(0.150, -0.112, -0.056)], [0.008, 0.026, 0.032, 0.003], ['head', 'ribbonA1', 'ribbonA2'], 'ribbon', 73, up=(-0.2, 0.7, 0.9), v=(0.12, 0.54)); self.strip('cap3', [K, K + V(0.012, -0.046, -0.028), K + V(0.030, -0.112, -0.040), K + V(0.026, -0.190, -0.036)], [0.008, 0.023, 0.027, 0.003], ['head', 'ribbonB1', 'ribbonB2'], 'ribbon', 74, up=(0.5, 0.1, 0.9), v=(0.56, 0.98))

    def shirt(self):
        self.only(super().shirt, 'cuff'); b = self.b; i = [k for k, (n, _) in enumerate(b.parts) if n == 'shirt'][0]; b.mark[i][b.uv[i][:, 0] > 0.638] = SKIN

    def fray(self): self.arm_rag('cuff', -0.034, 0.028, 0.0006, 0.0470, 0.018, 5, 'sleeve', W=self.cloth_w)
    def arms(self):
        self.only(super().arms, 'band'); sk, b = self.sk, self.b; sh, d = sk.at('armR'), unit(sk.at('foreR') - sk.at('armR')); prof = [(0.352, 0.0280), (0.350, 0.0372), (0.357, 0.0392), (0.395, 0.0366), (0.436, 0.0338), (0.443, 0.0342), (0.442, 0.0255)]; g = self.ring(sh, d, prof if self.hi else [prof[k] for k in (0, 1, 3, 5, 6)], self.r(10, 18), 1.04); b.grid('bandR', g, solid(sk, g.P, 'twistR') * 0.6 + solid(sk, g.P, 'foreR') * 0.4, 'bracer', CLOTH, group=17)

    def slacks(self):
        self.trousers([(0.765, 0.0820, 0.091, 0.098), (0.690, 0.0830, 0.088, 0.090), (0.600, 0.0830, 0.087, 0.085), (0.520, 0.0790, 0.082, 0.080), (0.430, 0.0840, 0.088, 0.086), (0.375, 0.0860, 0.090, 0.088), (0.352, 0.0740, 0.078, 0.076)]); self.leg_rag(0.330, 0.086, 0.066, 11, 'rag')
    def boots(self): self.only(super().boots, 'top')

    def waist(self):
        """a rope for a belt, wound twice"""
        sk, b = self.sk, self.b; C = self.r(20, 34); c = self.r(5, 7)
        for i, (y, ph) in enumerate(((0.978, 0.0), (0.952, 1.2))):
            P = np.array([[V((0.131 + 0.0125 * math.cos(q)) * math.sin(t), y + 0.0045 * math.sin(3 * t + ph) + 0.0125 * math.sin(q), ((0.101 if math.cos(t) > 0 else 0.100) + 0.0125 * math.cos(q)) * math.cos(t)) for t in np.arange(C) / C * TAU] for q in np.linspace(0, TAU, c)]); b.grid(f'belt{i}', Piece(P), solid(sk, P, 'hips'), 'rope', CLOTH, group=50 + i)
        k = rbox(V(-0.082, 0.965, 0.094), (0.022, 0.020, 0.015), ry(-34), 2.3, self.r(8, 10), 0.7, 'low'); b.grid('belt2', k, solid(sk, k.P, 'hips'), 'sash', CLOTH, group=52, v=(0, 0.08))

    def sash(self):
        self.strip('sashA', [(-0.084, 0.965, 0.100), (-0.094, 0.900, 0.112), (-0.104, 0.800, 0.122), (-0.098, 0.690, 0.126)], [0.014, 0.034, 0.042, 0.020], ['ropeA1', 'ropeA2'], 'sash', 53, up=(-0.5, 0, 1), v=(0.10, 0.60)); self.strip('sashB', [(-0.096, 0.965, 0.088), (-0.124, 0.905, 0.082), (-0.142, 0.830, 0.086), (-0.146, 0.755, 0.086)], [0.012, 0.028, 0.032, 0.012], ['ropeB1', 'ropeB2'], 'sash', 54, up=(-1, 0, 0.7), v=(0.62, 0.98))
        low = lambda t: 0.890 - 0.015 * math.sin(2 * t); at = lambda y0, g: lambda t, k, d=0.0: V((0.127 + g - k) * math.sin(t), (y0 or low(t)) - d, (0.100 + g - k) * math.cos(t)); self.rag('rags', at(0.962, 0.0), at(None, 0.020), 0.040, 31, 'tails', self.skirt_w, self.r(16, 30), group=55)

    def earrings(self):
        for s in (1, -1): self.hoop(f'ear{3 + (s > 0)}', V(s * 0.1035, 1.4800, -0.010), 0.0125, 0.0024, 'head', 90 + (s > 0), (1, 0, 0.35 * s))

    def charts(self):
        c = {k: H.CHARTS[k] for k in ('head', 'shirt', 'boot', 'sole', 'hand', 'ear')}; c.update(leg=(100, 90), arm=(110, 180), neck=(240, 170), trousers=(440, 270), rag=(260, 70), tails=(280, 60), rope=(260, 26), bandana=(320, 150), ribbon=(90, 230), sash=(90, 230), sleeve=(160, 50), bracer=(180, 70), nose=(60, 60), gold=(60, 40), collar=(260, 50)); return c


# ------------------------------------------------------------------------------------------------- the cutthroat
class Cutthroat(Crew):
    """lean, well dressed and cruel; two blades"""
    APART = ('scab',); JAW = 0.06
    PARTS = 'head hair tail beard neck shirt slv collar lapels skirts arms hands breeches boots waist scabbards tricorn plume'
    FIT_Y = [(-1, -1), (0.09, 0.095), (0.30, 0.392), (0.468, 0.560), (0.845, 1.030), (0.971, 1.192), (1.12, 1.345), (1.322, 1.508), (1.36, 1.530), (1.424, 1.576), (3, 3.15)]
    GIRTH = [(0.0, 1.08, 1.04), (0.80, 1.06, 1.04), (0.971, 0.98, 1.00), (1.05, 1.03, 1.00), (1.12, 1.12, 0.99), (1.21, 1.20, 1.03), (1.32, 1.20, 1.04), (2, 1.2, 1.1)]
    HEAD, CHIN = (1.04, 0.95, 1.0), 1.572; ARM = (0.168, 1.494, 0.284, 0.254, 1.10, 1.10); LEG = (0.092, 0.114, 1.08, 1.08); COLLAR = 0.176
    RAW = ('pony', 'tie'); P0 = V(0, 1.640, -0.150); PONY = [P0, P0 + V(0, -0.050, -0.052), P0 + V(0.006, -0.130, -0.074), P0 + V(0.002, -0.215, -0.070), P0 + V(-0.010, -0.290, -0.086)]
    EXTRA = [('hairF', 'head', hp(-8, 40, 1.10), 'head'), ('hairL', 'head', hp(88, 10, 1.05), 'head'), ('hairR', 'head', hp(-88, 10, 1.05), 'head'), ('pony1', 'head', PONY[1], 'raw'), ('pony2', 'pony1', PONY[2], 'raw'), ('pony3', 'pony2', PONY[3], 'raw'), ('plume', 'head', hp(66, 62, 1.70), 'head')]
    FACE = dict(eye=(0.0385, 1.5270, 0.0245, 0.0142), mouth=(1.4610, 0.0380), browW=1.45, brow=0.0250, iris=(0x3a1c0c, 0xb07434), line=0x241014, brows=0x1c1014, mark='patch')
    collar, lapels, breeches, skirts = Fitch.collar, Fitch.lapels, Fitch.breeches, Fitch.skirts

    def hair(self):
        self.cap([(-180, -30), (-150, -28), (-118, -16), (-96, 4), (-76, 12), (-52, 28), (0, 40), (52, 28), (76, 12), (96, 4), (118, -16), (150, -28), (180, -30)], ((0, 0.98), (0.35, 1.0), (0.6, 1.05), (0.93, 1.05), (1, 0.95)))
        L = self.lock; k = dict(wide=0.28, sharp=1.2, k0=0.5, rows=self.r(7, 10))
        for pts, w, b in (([(-24, 44, 1.02), (-40, 34, 1.16), (-58, 16, 1.22), (-72, -6, 1.24), (-74, -24, 1.34)], 0.036, 'hairF'), ([(-14, 46, 1.02), (-24, 34, 1.17), (-38, 18, 1.20), (-52, 0, 1.22)], 0.028, 'hairF'), ([(30, 46, 1.02), (50, 34, 1.16), (68, 14, 1.22), (78, -10, 1.24), (78, -30, 1.36)], 0.036, 'hairF'),
                          ([(-70, 30, 1.02), (-86, 8, 1.20), (-96, -14, 1.30), (-94, -32, 1.56), (-88, -34, 1.76)], 0.034, 'hairR'), ([(72, 28, 1.02), (88, 6, 1.20), (98, -16, 1.30), (98, -34, 1.54), (92, -36, 1.74)], 0.034, 'hairL')): L(pts, w, w * 0.45, b, name='lock', **k)
        for a in (-150, -120, 150, 120, 180): e = 180 if a > 0 else -180; L([(a, 24, 1.00), (a * 0.8 + e * 0.2, 0, 1.18), (a * 0.3 + e * 0.7, -20, 1.20), (e, -34, 1.16)], 0.046, 0.024, 'head', name='lock', rows=self.r(6, 9), wide=0.45, sharp=2.2, k0=0.8)

    def tail(self):
        sk, b = self.sk, self.b; C = self.r(7, 10)
        for n, (off, w, tw) in enumerate(((V(0, 0, 0), 1.0, 0.8), (V(0.022, 0.010, -0.010), 0.6, 1.8), (V(-0.024, 0.020, 0.0), 0.5, -1.6))):
            path = [p + off * k for p, k in zip(self.PONY, (0, 0.8, 1.2, 1.6, 2.4))]; p = tube(path, np.array([0.018, 0.034, 0.040, 0.030, 0.002]) * w, np.array([0.018, 0.027, 0.030, 0.022, 0.002]) * w, C=C, up=(1, 0, 0.2), n=1.8, R=self.r(9, 15), twist=tw); b.grid(f'pony{n}', p, chain(sk, p.P, ['head', 'pony1', 'pony2', 'pony3'], 0.03), 'pony', HAIR, group=95 + n, u=(0.33 * n, 0.33 * n + 0.32))
        g = self.ring(self.P0 + V(0, -0.010, -0.012), unit(V(0, -0.7, -0.7)), [(-0.012, 0.018), (-0.011, 0.025), (0, 0.028), (0.011, 0.025), (0.012, 0.018)], self.r(8, 12)); b.grid('tie', g, solid(sk, g.P, 'head'), 'ribbon', CLOTH, group=99)

    def beard(self):
        for a, w in ((-9, 0.013), (0, 0.016), (9, 0.013)): self.lock([(a, -46, 1.00), (a, -52, 1.08), (a * 0.7, -58, 1.16), (a * 0.3, -63, 1.32)], w, 0.011, 'jaw', name='beard', rows=self.r(5, 7), wide=0.4, sharp=1.4, k0=0.6)

    def shirt(self): self.only(super().shirt, 'cuff')
    def slv(self):
        """full sleeves tied below the elbow; over them the waistcoat's bound shoulder"""
        sk, b = self.sk, self.b
        for s, S in ((1, 'L'), (-1, 'R')):
            sh, d = sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)); prof = [(0.100, 0.0520), (0.130, 0.0580), (0.175, 0.0600), (0.220, 0.0620), (0.262, 0.0630), (0.292, 0.0560), (0.306, 0.0420), (0.316, 0.0400), (0.330, 0.0450), (0.326, 0.0340)]; prof = prof if self.hi else [prof[k] for k in (0, 1, 3, 4, 5, 6, 8, 9)]
            p = self.ring(sh, d, prof, self.r(10, 16)); b.grid('slv' + S, p, chain(sk, p.P, ['arm' + S, 'fore' + S], 0.045), 'slv', CLOTH, group=7 if s > 0 else 8)
            p = self.ring(sh, d, [(0.300, 0.0400), (0.302, 0.0465), (0.314, 0.0475), (0.321, 0.0440), (0.320, 0.0380)], self.r(8, 14)); b.grid('cuff' + S, p, solid(sk, p.P, 'fore' + S), 'slv', CLOTH, group=73 if s > 0 else 74, v=(0.9, 1.0)); o = sh + d * 0.312 + V(s * 0.040, 0.030, 0.004)
            for i, q in enumerate((V(s * 0.040, 0.004, 0.012), V(s * 0.034, -0.040, 0.010))): self.strip(f'bangle{i}{S}', [o - V(s * 0.012, 0.010, 0), o + q * 0.55, o + q * 1.5], [0.006, 0.015, 0.002], ['fore' + S], 'slv', 100 + i + 4 * (s > 0), up=(0, 0.4, 1), v=(0.9, 1.0))
            p = self.ring(sh, d, [(-0.036, 0.0006), (-0.016, 0.0330), (0.010, 0.0460), (0.028, 0.0510), (0.034, 0.0500), (0.030, 0.0440)], self.r(10, 18)); b.grid('bangle8' + S, p, self.cloth_w(p.P), 'edge', CLOTH, group=108 + (s > 0))

    def arms(self):
        self.only(super().arms, 'band'); sk, b = self.sk, self.b
        for s, S in ((1, 'L'), (-1, 'R')): sh, d = sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)); g = self.ring(sh, d, [(0.436, 0.0250), (0.434, 0.0312), (0.441, 0.0330), (0.462, 0.0312), (0.480, 0.0290), (0.482, 0.0230)], self.r(9, 16), 1.05); b.grid('band' + S, g, solid(sk, g.P, 'twist' + S), 'bracer', CLOTH, group=16 if s > 0 else 17)

    def waist(self): self.strap_belt(((0.998, -0.002), (1.000, 0.0060), (0.992, 0.0105), (0.972, 0.0125), (0.940, 0.0120), (0.926, 0.0080), (0.928, -0.002)), a=0.1290, f=0.1020, bk=0.1020); self.buckle(V(0.0, 0.964, 0.1185), 1.15)

    def scabbards(self):
        """one at each hip, empty: the blades are in his hands"""
        b = self.b
        for s, S in ((1, 'L'), (-1, 'R')):
            path = [V(s * 0.160, 0.905, 0.050), V(s * 0.182, 0.800, 0.034), V(s * 0.200, 0.690, 0.012), V(s * 0.212, 0.590, -0.012)]; p = tube(path, [0.021, 0.020, 0.018, 0.014], [0.0095, 0.009, 0.008, 0.006], C=self.r(6, 8), up=(0.1, 0, 1), R=self.r(5, 8), n=2.6); b.grid('scab0' + S, p, self.skirt_w(p.P), 'scab', CLOTH, group=110 + (s > 0)); ext = [*path, path[-1] * 2 - path[-2]]; at = lambda k, ext=ext: V(*(np.interp(k * 3, [0, 1, 2, 3, 4], [q[j] for q in ext]) for j in range(3)))
            for i, (k0, k1, w) in enumerate(((0.0, 0.16, 0.0245), (0.86, 1.03, 0.0180))): p = tube([at(k0 + 0.001), at(k0 + 0.03), at((k0 + k1) / 2), at(k1)], [w * 0.8, w, w * 0.96, w * (0.94 if i == 0 else 0.2)], [0.009, 0.0135, 0.0125, 0.011 if i == 0 else 0.004], C=self.r(6, 8), up=(0.1, 0, 1), R=self.r(4, 5), n=2.8); b.grid(f'scab{i + 1}{S}', p, self.skirt_w(p.P), 'gold', GOLD, group=112 + i + 2 * (s > 0), v=(0.0, 0.3))

    # ---- the hat
    def tricorn(self, peak=1.2, lift=1.55, wide=1.0, mid=-0.030):
        """a round crown; a brim turned up on three sides, its corners out over the shoulders and behind"""
        sk, b = self.sk, self.b; C = self.r(26, 48); az = np.arange(C) / C * 360 - 180; o = V(0, 1.612, H.HC[2] - 0.004); up = lambda P: solid(sk, P, 'hat' if 'hat' in sk.index else 'head')      # a hat that comes off has a bone
        R = [(0.108, -0.012), (0.110, 0.030), (0.104, 0.070), (0.088, 0.094), (0.050, 0.104), (0.001, 0.106)]; P = np.array([[o + V(r * 0.98 * math.sin(math.radians(a)), y * peak, r * 1.12 * math.cos(math.radians(a))) for a in az] for r, y in R]); b.grid('hat0', Piece(P), up(P), 'crown', CLOTH, group=120)
        for i, (n, _) in enumerate(b.parts):                               # hair stays under the brim, or inside the crown
            if n.startswith(('lock', 'scalp')): q = b.pos[i] - o; r = np.hypot(q[:, 0] / 0.98, q[:, 2] / 1.10); q[:, 1] = np.where(r > 0.098, np.minimum(q[:, 1], -0.026), np.minimum(q[:, 1], 0.072 * peak)); b.pos[i] = o + q
        # corners at both sides (a little forward) and behind; between them the brim stands up, the middle of the front lower or higher by `mid`
        c = np.array([78.0, -78.0, 180.0]); dist = np.min(np.abs((az[:, None] - c[None] + 180) % 360 - 180), 1); corner = np.exp(-(dist / 30.0) ** 2); front = np.exp(-(az / 26.0) ** 2); reach = (0.046 + 0.080 * corner + 0.012 * front) * wide; high = (0.082 * (1 - corner) ** 0.8 + mid * front + 0.022 * corner) * lift; low = -0.012 * corner
        def brim(k, h, off): return [o + V((0.108 + reach[i] * k + off * 0.7) * 0.98 * math.sin(math.radians(a)), low[i] * k + high[i] * h - 0.010 - off * 0.7, (0.108 + reach[i] * k + off * 0.7) * 1.08 * math.cos(math.radians(a))) for i, a in enumerate(az)]
        rows = [brim(0.0, 0.0, 0), brim(0.55, 0.10, 0), brim(0.88, 0.45, 0), brim(1.0, 0.92, 0), brim(1.02, 1.0, 0.003), brim(1.04, 0.92, 0.009), brim(0.93, 0.42, 0.010), brim(0.58, 0.05, 0.009), brim(0.0, -0.05, 0.008)]; vs = [0, 0.20, 0.34, 0.46, 0.50, 0.54, 0.66, 0.82, 1.0]
        if not self.hi: rows, vs = [rows[k] for k in (0, 2, 3, 5, 6, 8)], [vs[k] for k in (0, 2, 3, 5, 6, 8)]
        P = np.array(rows); b.grid('hat1', Piece(P), up(P), 'brim', CLOTH, group=121, vs=vs)

    def plume(self):
        """one short red feather, curling back"""
        a = hp(58, 44, 1.42); path = [a, a + V(0.016, 0.046, -0.012), a + V(0.052, 0.084, -0.034), a + V(0.104, 0.092, -0.058), a + V(0.150, 0.062, -0.078)]
        for i, (k, w) in enumerate(((V(0, 0, 0), 0.026), (V(0.006, 0.024, 0.010), 0.018))): self.strip(f'hat{2 + i}', [p + k * (j / 4) for j, p in enumerate(path)], [0.006, w * 0.9, w * 1.1, w * 0.9, 0.002], ['plume'], 'plume', 122 + i, up=(-0.35, 0.6, 0.7), th=0.006, v=(0.5 * i, 0.5 * i + 0.49))

    def charts(self):
        c = {k: H.CHARTS[k] for k in ('head', 'ear')}; c.update(shirt=(520, 200), hair=(210, 150), scalp=(70, 30), neck=(220, 140), arm=(70, 80), hand=(150, 110), slv=(170, 120), lapel=(80, 120), coat=(540, 220), trousers=(270, 180), belt=(260, 44), gold=(110, 60), collar=(300, 70), pony=(180, 150), ribbon=(50, 26), edge=(150, 30), bracer=(90, 34), scab=(60, 110), crown=(200, 80), brim=(420, 130), plume=(70, 120), boot=(190, 120), boottop=(170, 60), sole=(150, 40)); return c


# ------------------------------------------------------------------------------------------------ the lost sailor
class Ghost(Crew):
    """drowned, and walking home: a torn jacket, wet hair, blank bright eyes, feet that are only mist"""
    PARTS = 'head hair neck shirt slv collar cape lapels skirts kerchief arms hands slacks shins bare weed lamp'
    FIT_Y = [(-1, -1), (0.09, 0.092), (0.30, 0.365), (0.468, 0.548), (0.845, 1.010), (0.971, 1.165), (1.12, 1.315), (1.322, 1.462), (1.36, 1.486), (1.424, 1.540), (3, 3.116)]
    GIRTH = [(0.0, 1.0, 1.0), (0.80, 1.02, 1.0), (0.971, 1.0, 1.02), (1.12, 1.06, 1.06), (1.21, 1.06, 1.06), (1.32, 1.02, 1.0), (2, 1.0, 1.0)]
    HEAD, CHIN = (1.05, 0.94, 0.98), 1.536; ARM = (0.146, 1.440, 0.280, 0.262, 1.0, 1.10); LEG = (0.090, 0.104, 0.96, 1.0); COLLAR = 0.132
    _T = math.radians(D['arm_out']); FIST = V(-(D['shoulder_x'] + math.sin(_T) * (D['upper'] + D['fore'] + 0.094)), D['shoulder_y'] - math.cos(_T) * (D['upper'] + D['fore'] + 0.094), D['shoulder_z'])
    EXTRA = [('swing', 'handR', FIST, 'claw'), ('hairF', 'head', hp(-8, 40, 1.10), 'head'), ('hairL', 'head', hp(84, -10, 1.15), 'head'), ('hairR', 'head', hp(-84, -10, 1.15), 'head'), ('hairB', 'head', hp(180, -14, 1.15), 'head')]
    FACE = dict(eye=(0.0385, 1.5260, 0.0265, 0.0205), mouth=(1.4600, 0.0300), brow=0.0330, iris=(0xbff5e6, 0xffffff), line=0x23484a, brows=0x35605f, mark='blank')
    lapels = Fitch.lapels

    def hair(self):
        """long and wet, parted, hung in ropes to the shoulders"""
        self.cap([(-180, -36), (-150, -34), (-118, -20), (-96, 4), (-76, 14), (-52, 30), (0, 44), (52, 30), (76, 14), (96, 4), (118, -20), (150, -34), (180, -36)], ((0, 1.16), (0.35, 1.16), (0.75, 1.12), (0.93, 1.05), (1, 0.95)))
        L = self.lock; big = dict(wide=0.35, sharp=1.5, k0=0.5, rows=self.r(8, 12)); thin = dict(wide=0.3, sharp=1.2, k0=0.4, rows=self.r(7, 10))
        for s, S in ((1, 'hairL'), (-1, 'hairR')):
            L([(s * 6, 80, 1.10), (s * 26, 58, 1.30), (s * 46, 32, 1.30), (s * 60, 2, 1.26), (s * 62, -26, 1.40), (s * 56, -44, 1.72)], 0.050, 0.022, 'hairF', name='lock', **big); L([(s * 14, 78, 1.10), (s * 50, 60, 1.32), (s * 74, 34, 1.36), (s * 86, 2, 1.36), (s * 90, -28, 1.52), (s * 86, -44, 1.90)], 0.054, 0.024, S, name='lock', **big)
            L([(s * 50, 70, 1.10), (s * 84, 50, 1.32), (s * 104, 22, 1.37), (s * 112, -8, 1.36), (s * 114, -34, 1.52), (s * 108, -50, 1.96)], 0.054, 0.024, S, name='lock', **big); L([(s * 96, 62, 1.10), (s * 124, 40, 1.32), (s * 136, 12, 1.36), (s * 140, -16, 1.34), (s * 140, -40, 1.50), (s * 134, -53, 1.90)], 0.054, 0.024, 'hairB', name='lock', **big)
            L([(s * 150, 60, 1.10), (s * 160, 36, 1.33), (s * 164, 8, 1.36), (s * 166, -20, 1.34), (s * 166, -44, 1.52), (s * 162, -56, 1.92)], 0.052, 0.024, 'hairB', name='lock', **big); L([(s * 72, 30, 1.10), (s * 90, 8, 1.44), (s * 94, -16, 1.66), (s * 90, -30, 1.98)], 0.018, 0.010, S, name='lock', **thin)
        for a, e, r2, s in ((34, -36, 1.9, 1), (-38, -34, 1.9, -1), (70, -40, 2.2, 1), (-72, -38, 2.2, -1), (104, -44, 2.3, 1), (-106, -42, 2.3, -1), (138, -48, 2.2, 1), (-140, -48, 2.2, -1)): L([(a, 56, 1.18), (a * 1.05, 26, 1.42), (a * 1.08, -4, 1.48), (a * 1.02, e + 14, 1.60), (a * 1.10, e, r2 * 0.92), (a * 1.16, e + 2, r2)], 0.020, 0.011, 'hairF' if abs(a) < 50 else ('hairL' if s > 0 else 'hairR') if abs(a) < 120 else 'hairB', name='lock', **thin)
        L([(-10, 78, 1.12), (-16, 52, 1.30), (-30, 28, 1.26), (-44, 4, 1.24), (-46, -24, 1.28), (-36, -44, 1.46)], 0.016, 0.009, 'hairF', name='lock', **thin); L([(8, 78, 1.12), (22, 50, 1.29), (38, 24, 1.24), (44, -2, 1.22), (40, -28, 1.32)], 0.022, 0.011, 'hairF', name='lock', **thin); L([(180, 78, 1.10), (180, 40, 1.34), (180, 6, 1.37), (180, -24, 1.36), (180, -56, 1.80)], 0.056, 0.026, 'hairB', name='lock', **big)

    def shirt(self): self.only(super().shirt, 'cuff')
    def slv(self):
        sk, b = self.sk, self.b
        for s, S in ((1, 'L'), (-1, 'R')):
            sh, d = sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)); prof = [(0.110, 0.0530), (0.140, 0.0580), (0.200, 0.0570), (0.255, 0.0585), (0.310, 0.0620), (0.345, 0.0640), (0.342, 0.0560)]; p = self.ring(sh, d, prof if self.hi else [prof[k] for k in (0, 1, 3, 4, 5, 6)], self.r(10, 16)); b.grid('slv' + S, p, chain(sk, p.P, ['arm' + S, 'fore' + S, 'twist' + S], [0.045, 0.05]), 'slv', CLOTH, group=7 if s > 0 else 8)
        self.arm_rag('cuff', 0.290, 0.350, 0.0600, 0.0690, 0.066, 41, 'sleeve')

    def cape(self):
        """the square flap of a sailor's collar, down his back"""
        n = self.r(9, 15); xs = np.linspace(-1, 1, n); rows = [(1.318, 0.052, 0.0), (1.296, 0.098, 0.004), (1.250, 0.122, 0.010), (1.190, 0.128, 0.013), (1.132, 0.130, 0.015)]
        def at(x, y, w, g): X = x * w; return V(X, y, -(0.1080 + g) * math.sqrt(max(0.0, 1 - (X / 0.158) ** 2)) * float(np.interp(y, [1.13, 1.25, 1.32], [1.0, 0.98, 0.66])))
        P = np.array([[at(x, y, w, g) for x in xs] for y, w, g in rows] + [[at(x, y, w * 0.985, g - 0.0055) for x in xs] for y, w, g in rows[::-1]]); self.b.grid('cape', Piece(P, closed=False), self.cloth_w(P) * 0.35 + solid(self.sk, P, 'chest') * 0.65, 'cape', CLOTH, group=78, vs=[0, 0.12, 0.40, 0.72, 0.97, 1, 1, 1, 1, 1])

    def skirts(self):
        """the jacket below the waist, open, in tatters"""
        rows = [(0.995, 0.130, 0.100, 0.102, 0.50), (0.940, 0.140, 0.110, 0.114, 0.50), (0.870, 0.152, 0.120, 0.128, 0.48), (0.800, 0.162, 0.128, 0.138, 0.46)]; n = self.r(15, 29); j = ragged(n, 53) * 0.085; j[0] = j[-1] = 0.055; P = []
        def arc(y, a, f, bk, g, d, drop=0.0): t = np.linspace(g, TAU - g, n); e = 2 / 2.15; s_, c = np.sin(t), np.cos(t); return np.stack([(a - d) * np.sign(s_) * np.abs(s_) ** e, np.full(n, y) - drop, (np.where(c > 0, f, bk) - d) * np.sign(c) * np.abs(c) ** e], 1)
        for y, a, f, bk, g in rows: P.append(np.concatenate([arc(y, a, f, bk, g, 0.0), arc(y, a, f, bk, g + 0.012, 0.0075)[::-1]]))
        y, a, f, bk, g = rows[-1]; P.append(np.concatenate([arc(y, a + 0.016, f + 0.012, bk + 0.016, g, 0.003, j), arc(y, a + 0.016, f + 0.012, bk + 0.016, g + 0.012, 0.005, j)[::-1]])); P = np.array(P); us = np.concatenate([np.linspace(0, 0.80, n), np.linspace(0.81, 0.99, n), [1.0]]); self.b.grid('coat', Piece(P), self.skirt_w(P), 'coat', CLOTH, group=77, us=us, vs=[0, 0.25, 0.55, 0.80, 1.0])

    def kerchief(self):
        sk, b = self.sk, self.b; T = H.torso_at; o = T(0.0, 1.150, True, 0.0130); k = rbox(o, (0.0165, 0.0165, 0.0115), None, 2.4, self.r(8, 10), 0.7, 'low'); b.grid('knot', k, solid(sk, k.P, 'chest'), 'scarf', CLOTH, group=11, v=(0, 0.1))
        for i, s in enumerate((1, -1)):
            p = tube([T(s * 0.058, 1.262, True, 0.006), T(s * 0.036, 1.205, True, 0.010), o], [0.010, 0.017, 0.010], [0.005, 0.007, 0.006], C=6, up=(0, 0.2, 1), R=self.r(5, 8)); b.grid(f'knot{1 + i}', p, solid(sk, p.P, 'chest'), 'scarf', CLOTH, group=12 + i, v=(0.12, 0.4))
            p = tube([o, T(s * 0.016, 1.108, True, 0.014), T(s * 0.024, 1.050, True, 0.016), T(s * 0.018, 1.000, True, 0.016)], [0.008, 0.019, 0.022, 0.002], [0.006, 0.005, 0.004, 0.001], C=6, up=(0, 0.1, 1), R=self.r(5, 9), n=1.7); b.grid(f'knot{3 + i}', p, solid(sk, p.P, 'chest') * 0.5 + solid(sk, p.P, 'spine') * 0.5, 'scarf', CLOTH, group=14 + i, v=(0.42 + 0.28 * i, 0.69 + 0.28 * i))

    def arms(self): self.only(super().arms, 'band')
    def slacks(self): self.trousers([(0.765, 0.0800, 0.088, 0.096), (0.690, 0.0800, 0.084, 0.088), (0.600, 0.0800, 0.084, 0.082), (0.500, 0.0820, 0.086, 0.084), (0.410, 0.0850, 0.090, 0.088), (0.350, 0.0870, 0.092, 0.090), (0.330, 0.0740, 0.078, 0.076)]); self.leg_rag(0.315, 0.091, 0.120, 61, 'rag', 0.06)

    def weed(self):
        """what the sea left on his left shoulder and arm"""
        sk, b = self.sk, self.b
        for i, (x, z, l, w) in enumerate(((0.108, 0.070, 0.190, 0.010), (0.128, 0.058, 0.250, 0.012), (0.148, 0.040, 0.170, 0.010), (0.140, -0.046, 0.200, 0.011), (0.112, -0.074, 0.150, 0.009))):
            f = 1 if z > 0 else -1; path = [V(x * 0.95, 1.316, z * 0.35), V(x, 1.306, z * 0.9), V(x + 0.010, 1.300 - l * 0.45, z + 0.034 * f), V(x - 0.004, 1.300 - l * 0.8, z + 0.044 * f), V(x + 0.010, 1.300 - l, z + 0.044 * f)]; p = tube(path, [w * 0.6, w, w * 1.1, w * 0.9, 0.001], [0.004, 0.004, 0.0035, 0.003, 0.001], C=5, up=(0, 0.3, f), R=self.r(6, 10), n=1.8, twist=0.5); b.grid(f'weed{i}', p, self.cloth_w(p.P), 'weed', CLOTH, group=130 + i, u=(0.2 * i, 0.2 * i + 0.19))
        for i, (x, y, z, r) in enumerate(((0.128, 1.322, 0.026, 0.0165), (0.152, 1.312, 0.006, 0.0145), (0.140, 1.318, -0.022, 0.0130), (0.106, 1.326, 0.002, 0.0120), (0.116, 1.312, 0.052, 0.0110))): g = self.ring(V(x, y, z), unit(V(0.5, 1, 0.1 + z * 6)), [(-0.006, r * 1.05), (0.004, r), (r * 0.9, r * 0.62), (r * 0.94, r * 0.42), (r * 0.5, r * 0.18), (r * 0.42, 0.0005)], self.r(7, 10)); b.grid(f'shell{i}', g, self.cloth_w(g.P), 'shell', CLOTH, group=140 + i)

    def lamp(self):
        """a ship's lantern, still lit, hung from his right fist"""
        sk, b = self.sk, self.b; wr = sk.at('handR'); d = unit(wr - sk.at('foreR')); o = wr + d * 0.086; C = self.r(8, 12); th = np.arange(C) / C * TAU; e2 = unit(np.cross(d, V(0, 0, 1))); e3 = np.cross(d, e2); W = lambda P: solid(sk, P, 'swing'); turn = lambda prof: np.array([[o + d * y + (e2 * math.sin(t) + e3 * math.cos(t)) * r for t in th] for y, r in prof])
        for i, (prof, glass) in enumerate((([(0.060, 0.001), (0.060, 0.012), (0.074, 0.018), (0.092, 0.036), (0.100, 0.037), (0.102, 0.001)], False), ([(0.098, 0.028), (0.135, 0.034), (0.172, 0.029)], True), ([(0.168, 0.001), (0.168, 0.036), (0.178, 0.039), (0.192, 0.036), (0.196, 0.001)], False))): P = turn(prof); b.grid(f'claw{i}', Piece(P), W(P), 'glass' if glass else 'gold', LIT if glass else GOLD, group=150 + i, ink=0.0 if glass else 1.0, v=(0, 1) if glass else (0, 0.5))
        for i in range(4): t = i * TAU / 4 + 0.4; q = (e2 * math.sin(t) + e3 * math.cos(t)) * 0.0345; p = tube([o + q + d * 0.096, o + q * 1.12 + d * 0.135, o + q + d * 0.172], 0.0026, C=4, up=tuple(e2 * 0.3 + e3)); b.grid(f'claw{3 + i}', p, W(p.P), 'gold', GOLD, group=153 + i, v=(0.5, 0.6))
        G = np.array([[o + d * 0.036 + (d * math.cos(a) + e3 * math.sin(a)) * (0.030 + 0.003 * math.cos(q)) + e2 * 0.003 * math.sin(q) for a in th] for q in np.linspace(0, TAU, 5)]); b.grid('claw8', Piece(G), W(G), 'gold', GOLD, group=160, v=(0.6, 0.8))

    def charts(self):
        c = {k: H.CHARTS[k] for k in ('head', 'ear', 'hand')}; c.update(shirt=(520, 220), hair=(260, 180), scalp=(70, 30), neck=(220, 150), arm=(70, 100), leg=(70, 80), foot=(110, 70), slv=(170, 140), sleeve=(220, 60), lapel=(80, 120), coat=(520, 170), cape=(260, 140), trousers=(380, 260), rag=(260, 90), scarf=(80, 150), weed=(110, 80), shell=(60, 50), gold=(70, 50), glass=(40, 40), collar=(260, 50)); return c


import pirates_paint                                                 # noqa: E402,F401

CAST.update(deckhand=Deckhand, cutthroat=Cutthroat, ghost=Ghost)
