"""deepfolk.py: the people of Lanternroot, under the sea (V3, lane hero): one Glimmerfolk body, dressed out of the wardrobe.

The pictures: docs/v3/art/cast/<name>.jpg. They share the fins, the lights in the skin and the bright eyes; size, hair, dress
and trade are their own. Importing this adds them to CAST and PAINT.
"""
import math

import numpy as np

from cast import CAST
from cast_paint import button
from folk_paint import cheeks, dark, dress, light, lines, mix
from cast_paint import BARE, PAINT
from hero_paint import band
from hero_sculpt import CLOTH, GOLD, HAIR, hp, rbox, rx, ry, rz, torso_at, torso_r, torso_w
from lumen import Glimmer
from mesh import Piece, TAU, V, chain, solid, ss, tube
from paint import curve
from villagers import girth, tall
from wardrobe import HAIRS, LIT, MANE, SACK, SASH, Wardrobe


class Deep(Glimmer, Wardrobe):
    """what they all share"""
    BASE = dict(Wardrobe.BASE, fin=(150, 90), lobe=(70, 40), hood=(330, 220), iron=(120, 60), basket=(260, 200), jar=(80, 60))
    skirt_w = Wardrobe.skirt_w; fit = Wardrobe.fit

    def bells(self, end=0.455, r=0.082, puff=0.058):
        """sleeves that widen all the way to the hand"""
        sk, b = self.sk, self.b
        for s, S in ((1, 'L'), (-1, 'R')):
            sh = sk.at('arm' + S); d = sk.at('fore' + S) - sh; d = d / np.linalg.norm(d); prof = [(0.128, 0.0525), (0.170, 0.0590), (0.232, puff), (0.300, puff * 1.10), (0.380, r * 0.86), (end - 0.012, r), (end, r * 0.99), (end - 0.006, r * 0.90), (end - 0.070, r * 0.62)]; p = self.ring(sh, d, prof if self.hi else [prof[k] for k in (0, 1, 3, 4, 5, 6, 7, 8)], self.r(11, 18)); b.grid('slv' + S, p, chain(sk, p.P, ['arm' + S, 'fore' + S, 'twist' + S], [0.045, 0.05]), 'slv', CLOTH, group=7 if s > 0 else 8)

    def hood(self):
        """up, and too big: an arch over the brow, a point at the back, its skirts on the shoulders"""
        sk = self.sk; m = self.r(13, 23); ph = np.radians(np.linspace(-150, 150, m)); rows = [(0.112, 0.164, 0.192, 1.548, 1.318), (0.098, 0.174, 0.206, 1.548, 1.314), (0.050, 0.186, 0.214, 1.546, 1.314), (-0.020, 0.186, 0.210, 1.542, 1.316), (-0.085, 0.172, 0.200, 1.534, 1.322), (-0.142, 0.144, 0.176, 1.528, 1.332), (-0.190, 0.094, 0.128, 1.516, 1.350), (-0.222, 0.0004, 0.060, 1.496, 1.396)]; P = []
        for z, w, h, cy, lo in rows: y = np.where(np.cos(ph) > 0, cy + h * np.cos(ph), cy + (cy - lo) * np.cos(ph) / 0.866); P.append(np.stack([w * np.sign(np.sin(ph)) * np.abs(np.sin(ph)) ** 0.8, y, np.full(m, z) + 0.020 * np.cos(ph) * (z > 0.04)], 1))
        P = np.array(P); c = np.array([0, 1.53, 0.0]); inner = P[:-1][::-1].copy(); inner[..., 0] *= 0.93; inner[..., 1] = c[1] + (inner[..., 1] - c[1]) * 0.945; G = np.concatenate([inner, P]); n = len(inner); t = ss(1.34, 1.45, G.reshape(-1, 3)[:, 1])[:, None]
        p = Piece(G, closed=False); a = P[4]; q = np.cross(a[m // 2 + 1] - a[m // 2], P[5][m // 2] - a[m // 2]); p.flip = bool(q[1] < 0); self.b.grid('hatH', p, solid(sk, G, 'head') * t + solid(sk, G, 'chest') * (1 - t), 'hood', CLOTH, group=120, vs=np.concatenate([np.linspace(0, 0.16, n), np.linspace(0.20, 1, len(P))]))

    def wraps(self, a=0.10, b_=0.30):
        """cloth wound round the shin, from under the knee into the sandal"""
        self.hems([(a, 0.0400), (a, 0.0500), (a + 0.02, 0.0520), ((a + b_) / 2, 0.0600), (b_ - 0.02, 0.0660), (b_, 0.0650), (b_, 0.0560)])


# ---- the lights in the skin: small drops, brighter in the middle, on both sides of the face
def lights(b, pts, col, core=0xFFFFFF, halo=0.45):
    ax, y, f = np.abs(b.x), b.y, (b.z > 0.02).astype(float)
    for px, py, R in pts: d = np.hypot(ax - px, y - py); b.lay(col, halo * f * ss(R * 2.2, R * 0.9, d)); b.lay(col, f * ss(R * 1.12, R * 0.90, d)); b.lay(core, 0.75 * f * ss(R * 0.60, R * 0.30, np.hypot(ax - px + R * 0.15, y - py - R * 0.2)))


BROW = ((0, 1.5720, 0.0034), (0, 1.5850, 0.0042), (0.0100, 1.5790, 0.0028), (0.0130, 1.5925, 0.0032), (0.0235, 1.5860, 0.0025)); UNDER = ((0.0290, 1.4985, 0.0022), (0.0370, 1.4935, 0.0032), (0.0470, 1.4950, 0.0036), (0.0565, 1.5000, 0.0028), (0.0430, 1.4860, 0.0020))


def finned(cv, c, fin, edge, tip=None):
    b = cv.on('fin0'); b.lay(c['deep'], 0.5 * ss(0.4, -0.5, b.n[:, 1])); b.lay(fin, 0.45 * ss(0.70, 1.0, b.v)); b.done()
    b = cv.on('fin1', 'fin2'); q = np.abs(np.cos(b.u * np.pi * 3)); b.lay(dark(fin), 0.40 * ss(0.70, 1.0, b.v)); b.lay(light(fin, 1.3), 0.70 * ss(0.75, 0.1, q) * ss(0.95, 0.3, b.v)); b.lay(edge, 0.80 * ss(0.972, 0.992, q)); b.lay(c['skin'], 0.8 * ss(0.14, 0.0, b.v)); b.lay(edge, 0.9 * ss(0.945, 0.975, b.v)); b.done()


def deep(who, spec, fin, edge):
    more = spec.get('more')
    def paint(cv, s=spec):
        s = dict(s); s['ch'] = dict(dict(fin=fin, lobe=s['skin']), **s['ch']); s['more'] = lambda cv, c: (finned(cv, c, fin, edge) if 'fin' in set(cv.chart) else None, more and more(cv, c)); dress(cv, s)
    PAINT[who] = paint; BARE[who] = ('hair', 'hair2', 'scalp', 'pony', 'gold', 'ribbon', 'sash', 'glass', 'jar', 'rope', 'strap', 'fin', 'lobe', 'foot', 'nose')


def cool(s, toward=0x6A78C0): return dict(warm=mix(s, toward, 0.30), deep=mix(dark(s, 0.55), 0x3A4A80, 0.18), light=mix(s, 0xF4FFF0, 0.40))
def wavelets(b, X, Y, k, T, pitch=0.060, a=0.0085, w=0.0022):
    """a running wave with a curl in it, as braid"""
    q = (X / pitch) % 1; b.lay(T, k * band(Y - a * np.sin(q * 2 * np.pi), w)); [b.lay(T, k * band(np.hypot((q - q0) * pitch, Y + s * a * 0.1) - a * 0.55, w * 0.8)) for q0, s in ((0.25, 1), (0.75, -1))]


# ================================================================================================= Mote
class Mote(Deep):
    """four foot nothing under a pack twice that: gone before you have counted your change"""
    PARTS = 'head fins tuft_ neck shirt_ collar bare_arms hands legs_ shins bare tunic belt_ pack'
    GOWN = True; FIT_Y = tall(0.950, 0.690, 0.580, 0.315, 0.914); GIRTH = girth(0.92, 0.88, 0.92, 0.90); HEAD, CHIN = (1.16, 1.02, 1.0), 0.946
    ARM = (0.116, 0.902, 0.178, 0.160, 0.80, 0.90); LEG = (0.076, 0.094, 0.80, 0.92); COLLAR = -0.424; EXTRA = [*HAIRS, SACK]
    FACE = dict(eye=(0.0415, 1.5240, 0.0305, 0.0300), mouth=(1.4620, 0.0410), brow=0.0400, browW=1.0, iris=(0x9a4a06, 0xffb62e), line=0x1e3a40, brows=0x6FA886)
    def tuft_(self):
        """hair like a wave about to break, all of it going one way"""
        self.under(1.13); k = dict(wide=0.34, sharp=1.35, k0=0.40, rows=self.r(7, 12)); L = []
        L += [([(-32, 48, 1.04), (-10, 64, 1.34), (50, 74, 1.58), (84, 62, 1.76), (92, 52, 2.02)], 0.050, 0.5, 'hairF'), ([(0, 50, 1.04), (24, 62, 1.32), (60, 60, 1.50), (82, 46, 1.66), (88, 40, 1.92)], 0.046, 0.5, 'hairF'), ([(30, 44, 1.04), (46, 50, 1.26), (68, 44, 1.42), (82, 32, 1.56), (88, 30, 1.80)], 0.042, 0.5, 'hairL'), ([(-66, 50, 1.06), (-66, 70, 1.40), (90, 86, 1.66), (86, 72, 1.92), (88, 66, 2.20)], 0.052, 0.5, 'hairT'),
              ([(-72, 34, 1.05), (-82, 30, 1.28), (-94, 22, 1.46), (-100, 24, 1.74)], 0.042, 0.5, 'hairR'), ([(-100, 48, 1.06), (-108, 50, 1.36), (-116, 40, 1.54), (-118, 40, 1.80)], 0.046, 0.5, 'hairT')]
        L += [([(-40, 40, 1.04), (-26, 34, 1.24), (-8, 25, 1.27), (10, 20, 1.30), (24, 22, 1.42)], 0.030, 0.5, 'hairF'), ([(22, 42, 1.04), (34, 30, 1.22), (48, 18, 1.26), (62, 14, 1.42)], 0.028, 0.5, 'hairF'), ([(-44, 38, 1.04), (-58, 24, 1.22), (-68, 8, 1.28), (-80, 2, 1.48)], 0.032, 0.5, 'hairR')]
        for s, S in ((1, 'hairL'), (-1, 'hairR')): L += [([(s * a, 40, 1.05), (s * (a + 6), 22, 1.32), (s * (a + 12), 4, 1.42), (s * (a + 18), -4, 1.62), (s * (a + 24), -2, 1.82)], 0.044, 0.5, S) for a in (72, 100, 128)]
        L += [([(150, 60, 1.08), (140, 70, 1.36), (110, 66, 1.58), (98, 54, 1.76), (94, 48, 2.00)], 0.050, 0.5, 'hairT'), ([(-140, 56, 1.08), (-150, 70, 1.38), (150, 76, 1.60), (120, 68, 1.82), (110, 60, 2.06)], 0.052, 0.5, 'hairT'), ([(180, 62, 1.08), (180, 50, 1.40), (176, 34, 1.52), (170, 30, 1.72)], 0.054, 0.5, 'hairT'), ([(-150, 52, 1.08), (-146, 40, 1.40), (-142, 24, 1.48), (-138, 22, 1.68)], 0.050, 0.5, 'hairT')] + [([(a, 30, 1.06), (a + 4, 8, 1.34), (a + 8, -14, 1.36), (a + 12, -24, 1.54), (a + 14, -24, 1.70)], 0.046, 0.5, 'hairB') for a in (156, -176, -150)]
        self.locks(L, **k)
    def legs_(self): self.gathered(0.385, 1.04)
    def tunic(self): self.gown(0.640, 0.92, waves=6)
    def belt_(self): self.ropebelt()
    def pack(self):
        """a basket as big as Mote, and everything that would not go in it tied on outside"""
        sk, b = self.sk, self.b; W = lambda P: torso_w(sk, P) * 0 + solid(sk, P, 'chest'); o = V(0, 1.080, -0.232); C = self.r(14, 24); th = np.arange(C) / C * TAU
        prof = [(-0.205, 0.001, 0.001), (-0.205, 0.120, 0.080), (-0.180, 0.165, 0.112), (-0.080, 0.196, 0.134), (0.040, 0.198, 0.136), (0.130, 0.178, 0.122), (0.158, 0.160, 0.110), (0.158, 0.130, 0.088), (0.146, 0.001, 0.001)]; e = 2 / 2.6
        P = np.array([[o + V(x * np.sign(math.sin(t)) * abs(math.sin(t)) ** e, y, z * np.sign(math.cos(t)) * abs(math.cos(t)) ** e) for t in th] for y, x, z in prof]); b.grid('pack', Piece(P), W(P), 'basket', CLOTH, group=175)
        p = tube([o + V(-0.190, 0.196, 0.030), o + V(0, 0.206, 0.040), o + V(0.190, 0.196, 0.030)], [0.050, 0.054, 0.050], C=self.r(9, 14), up=(0, 1, 0), R=self.r(5, 9)); g = np.concatenate([p.P[:1] * 0 + p.P[0].mean(0), p.P, p.P[-1:] * 0 + p.P[-1].mean(0)]); b.grid('pack1', Piece(g, flip=p.flip), W(g), 'bracer', CLOTH, group=176)
        for i, (x, z, h, r, q) in enumerate(((-0.105, -0.046, 0.060, 0.032, 0), (-0.030, -0.066, 0.048, 0.030, 1), (0.050, -0.056, 0.064, 0.030, 2), (0.118, -0.036, 0.046, 0.028, 3))):
            c = o + V(x, 0.150 + h * 0.6, z); C2 = self.r(8, 13); t2 = np.arange(C2) / C2 * TAU; P = np.array([[c + V(rr * math.sin(t), y, rr * math.cos(t)) for t in t2] for y, rr in ((-h, r * 0.8), (-h * 0.8, r), (h * 0.35, r), (h * 0.62, r * 0.55), (h * 0.70, r * 0.62), (h * 1.05, r * 0.58), (h * 1.05, 0.0006))]); b.grid(f'pack{2 + i}', Piece(P), W(P), 'jar', LIT if q in (0, 2) else CLOTH, group=177 + i, u=(q / 4 + 0.01, (q + 1) / 4 - 0.01))
        for s in (1, -1):
            a = o + V(s * 0.196, 0.110, 0.030); p = tube([a, a + V(s * 0.040, 0.010, 0.010), a + V(s * 0.052, -0.030, 0.012)], 0.0050, C=5, up=(0, 0, 1)); b.grid(f'pack{8 + (s > 0)}', p, W(p.P), 'rope', CLOTH, group=182 + (s > 0))
            for j, (dy, r) in enumerate(((-0.075, 0.036), (-0.215, 0.030))): c = a + V(s * 0.054, dy, 0.012 + 0.012 * j); q = rbox(c, (r, r * 1.10, r), None, 2.1, self.r(8, 13), 0.7, None); b.grid(f'pack{10 + 2 * (s > 0) + j}', q, W(q.P), 'glass', LIT, group=184 + 2 * (s > 0) + j); p = tube([c + V(0, r * 1.0, 0), c + V(0, r * 1.45, 0)], [r * 0.62, r * 0.34], C=self.r(6, 9), up=(0, 0, 1)); b.grid(f'pack{14 + 2 * (s > 0) + j}', p, W(p.P), 'rope', CLOTH, group=188 + 2 * (s > 0) + j)
        for s in (1, -1): p = tube([V(s * 0.104, 1.150, -0.130), V(s * 0.094, 1.300, -0.066), V(s * 0.088, 1.322, -0.010), torso_at(s * 0.082, 1.240, True, 0.012), torso_at(s * 0.092, 1.120, True, 0.012), V(s * 0.146, 1.060, 0.020), V(s * 0.128, 1.030, -0.110)], 0.0165, 0.0050, C=5, up=(0, 0.35, 1), R=self.r(11, 20), n=1.6); b.grid(f'pack{20 + (s > 0)}', p, torso_w(sk, p.P), 'strap', CLOTH, group=192 + (s > 0))
    CHART = dict(shirt=(520, 210), dress=(520, 170))


def mote_more(cv, c):
    O, T = 0xD9682A, 0xF6CE8A; X = lambda b: np.arctan2(b.x, b.z) * 0.17
    b = cv.on('dress'); wavelets(b, X(b), b.y - 0.700, (b.v < 0.94) * 1.0, T, 0.066, 0.012, 0.0028); b.lay(T, band(b.y - 0.668, 0.0034) * (b.v < 0.94)); b.lay(T, band(b.y - 0.732, 0.0022)); b.done()
    b = cv.on('shirt'); w = ((b.u - 0.64) % 0.18) / 0.17; o = (b.u > 0.638) * 1.0; b.lay(T, o * band(b.v - 0.90, 0.030)); b.lay(T, 0.9 * o * band(b.v - 0.78 - 0.035 * np.sin(w * 2 * np.pi * 7), 0.012)); F = (b.z > 0) * (b.u < 0.63); b.lay(T, F * band(np.abs(b.x) - np.interp(b.y, [1.13, 1.30], [0.006, 0.050]), 0.0046) * (b.y > 1.13)); b.done()
    b = cv.on('basket', chart=True); D = 0x3E2218; q = (b.u * 22) % 1; r = (b.v * 9) % 1; b.lay(D, 0.55 * ss(0.44, 0.34, b.noise(18, 1))); b.lay(0x9A6238, 0.5 * ss(0.58, 0.68, b.noise(26, 2))); p = np.minimum(np.abs(((b.u * 9 + b.v * 3) % 1) - 0.5), np.abs(((b.u * 9 - b.v * 3) % 1) - 0.5)) * (b.v > 0.2) * (b.v < 0.72) + 9 * ((b.v <= 0.2) | (b.v >= 0.72)); b.lay(D, 0.9 * (p < 0.13)); b.lay(0xD2A668, 0.95 * (p < 0.085)); b.lay(D, 0.9 * band(b.v - 0.74, 0.022)); b.lay(0xD2A668, band(b.v - 0.74, 0.013)); del q, r; b.done()
    b = cv.on('jar', chart=True); i = np.floor(b.u * 4).astype(int)
    for k, (col, hot) in enumerate(((0xF2A62C, 0xFFE27A), (0x8A62B4, 0xC9A4E8), (0xF2B42C, 0xFFEFA0), (0x4AA0A8, 0xA8E8E0))): f = (i == k) * 1.0; b.lay(col, f); b.lay(hot, 0.7 * f * ss(0.30, 0.12, np.abs(b.v - 0.30))); b.lay(0xFFFFFF, 0.6 * f * band((b.u * 4) % 1 - 0.30, 0.06) * (b.v > 0.1) * (b.v < 0.5)); b.lay(0xB9874E, f * (b.v > 0.70))
    b.done(); b = cv.on('glass', chart=True); b.lay(0xFFF3B0, 0.9 * ss(0.5, 0.1, np.abs(b.v - 0.5) * 2)); p = np.minimum(np.abs(((b.u * 5 + b.v * 3) % 1) - 0.5), np.abs(((b.u * 5 - b.v * 3) % 1) - 0.5)); b.lay(0x8A5A2A, 0.95 * (p < 0.07)); b.done()


deep('mote', dict(skin=0x74A89E, hair=0x9FDCAA, ch=dict(shirt=0xD9682A, dress=0xD9682A, collar=0xE27A38, trousers=0x7A4A66, belt=0xD8B47A, sash=0xD8B47A, bracer=0x7A4A66, basket=0x6E4028, jar=0xF2A62C, glass=0xFFC85A, scalp=0x6FB088), own=dict(cool(0x74A89E), hroot=0x5E9C7C, hdark=0x82C096, hlight=0xC2F0BE, htip=0xB4EAB4, hridge=0xDEFFD2), placket=False, gown_y=0.640, low=0.40, mud=False, face=lambda b, c, cv: lights(b, BROW + UNDER, 0xFFC23C, 0xFFF3B8), more=mote_more), 0xE8B27C, 0x9A5A34)


# ================================================================================================= Flicker
class Flicker(Deep):
    """she keeps the lamps, all of them, and has opinions about the dark"""
    PARTS = 'head fins bun_ neck shirt_ puffs_ bare_arms hands gown_ bangles shins shoes sash_'
    GOWN = SHOES = True; LOW = 0.12; BUST = 0.012; FIT_Y = tall(1.460, 1.110, 0.950, 0.505, 1.402); GIRTH = girth(0.98, 0.90, 0.96, 0.92); HEAD, CHIN = (1.08, 0.95, 1.0), 1.457
    ARM = (0.128, 1.386, 0.256, 0.224, 0.86, 0.96); LEG = (0.086, 0.100, 0.86, 0.96); EXTRA = [*HAIRS, *SASH]
    FACE = dict(eye=(0.0395, 1.5265, 0.0290, 0.0250), mouth=(1.4625, 0.0360), brow=0.0385, iris=(0x15694a, 0x66e6a4), line=0x1e3a34, brows=0x4E8A66)
    def bun_(self):
        self.under(1.05); k = dict(wide=0.45, sharp=2.0, k0=0.7, rows=self.r(8, 13)); L = []
        for s, S in ((1, 'hairL'), (-1, 'hairR')): L += [([(s * 8 + 8, 52, 1.03), (s * 30 + 4, 48, 1.22), (s * 58, 40, 1.25), (s * 96, 46, 1.24), (s * 140, 62, 1.22)], 0.046, 0.42, 'hairT'), ([(s * 64, 24, 1.02), (s * 86, 20, 1.18), (s * 112, 26, 1.23), (s * 146, 46, 1.24), (s * 170, 62, 1.22)], 0.044, 0.42, 'hairT'), ([(s * 92, 2, 1.01), (s * 112, 2, 1.17), (s * 138, 12, 1.22), (s * 164, 34, 1.24), (180, 58, 1.22)], 0.044, 0.42, 'hairB'), ([(s * 124, -18, 1.00), (s * 142, -10, 1.16), (s * 160, 6, 1.21), (s * 172, 30, 1.24), (180, 54, 1.22)], 0.042, 0.42, 'hairB')]
        L.append(([(180, -26, 1.00), (180, -8, 1.16), (180, 14, 1.22), (180, 40, 1.24), (180, 58, 1.22)], 0.042, 0.42, 'hairB')); self.locks(L, **k)
        # the bun: three coils over a core, a gold ring under it
        sk, b = self.sk, self.b; o = hp(180, 72, 1.50); W = lambda P: solid(sk, P, 'hairT'); q = rbox(o, (0.058, 0.050, 0.054), rx(-20), 2.1, self.r(10, 16), 0.7, None); b.grid('bun', q, W(q.P), 'hair', HAIR, group=60, u=(0.004, 0.16))
        for i, (tilt, r, y) in enumerate(((-18, 0.052, -0.016), (14, 0.050, 0.014), (62, 0.038, 0.020))): t = np.linspace(0, TAU * 0.93, 9); p = tube([o + rx(-20) @ rz(tilt) @ V(r * math.sin(a + i * 2), y + 0.004 * math.sin(2 * a), r * math.cos(a + i * 2)) for a in t], np.interp(t, [0, 1.2, 4.6, t[-1]], [0.006, 0.026, 0.026, 0.004]), C=self.r(5, 8), up=(0, 1, 0.1), R=self.r(12, 20)); b.grid(f'lock{70 + i}', p, W(p.P), 'hair', HAIR, group=61 + i, u=((i + 1) / 6 + 0.004, (i + 2) / 6 - 0.004))
        g = self.ring(hp(180, 72, 1.17), (hp(180, 72, 2) - hp(180, 72, 1)) / np.linalg.norm(hp(180, 72, 2) - hp(180, 72, 1)), [(-0.012, 0.036), (-0.010, 0.050), (0.010, 0.049), (0.012, 0.036)], self.r(10, 16)); b.grid('hat9', g, W(g.P), 'gold', GOLD, group=65, v=(0.6, 0.9))
        self.locks([([(20, 54, 1.04), (34, 44, 1.27), (54, 26, 1.31), (68, 2, 1.28), (72, -22, 1.32), (66, -42, 1.58), (70, -54, 2.00), (76, -58, 2.34)], 0.026, 0.5, 'hairL'), ([(6, 54, 1.04), (-14, 46, 1.25), (-38, 34, 1.29), (-58, 14, 1.27), (-70, -8, 1.32), (-68, -34, 1.46), (-64, -50, 1.86), (-70, -57, 2.24)], 0.026, 0.5, 'hairR'), ([(10, 54, 1.04), (2, 44, 1.22), (-14, 34, 1.23), (-34, 24, 1.23), (-46, 20, 1.34)], 0.028, 0.5, 'hairF')], wide=0.30, sharp=1.35, k0=0.4, rows=self.r(9, 15))
    def puffs_(self): self.puffs(0.066, 0.150)
    def gown_(self): self.gown(0.470, 0.84, waves=7)
    def bangles(self): self.armband(0.408, 0.420, 0.0320, 'gold', 'band', GOLD, v=(0.6, 0.9)); self.armband(0.426, 0.438, 0.0318, 'gold', 'bangle', GOLD, v=(0.6, 0.9), group=18)


def lampsewn(b, x, y, k, T, h=0.044):
    q, p = x / h, y / h; t = np.clip(p, 0.001, 0.999); belly = np.abs(q) / (0.40 * np.sin(np.pi * t ** 0.62) ** 0.9 * (1 - 0.30 * t) + 1e-3) + 9 * ((p <= 0.0) | (p >= 1.0)); b.lay(T, k * (belly < 1.0)); b.lay(0xFFE08A, k * ss(0.62, 0.5, belly) * (p > 0.14) * (p < 0.78)); b.lay(T, k * (np.hypot(q / 0.08, (p - 1.12) / 0.10) < 1)); [b.lay(T, k * b.stroke(curve((s * 0.44, 0.06), (s * 0.70, 0.28), (s * 0.56, 0.56)), [0.05, 0.05, 0.02], q, p)) for s in (1, -1)]


def flicker_more(cv, c):
    P, T = 0x6A3A76, 0xE2B050; b = cv.on('dress'); X = np.arctan2(b.x, b.z) * 0.19; k = (b.v < 0.94) * 1.0; w = X - 0.045 - 0.10 * (0.98 - b.y); f = (b.z > 0) * k; b.lay(dark(P), 0.65 * f * ss(0.0, 0.028, w) * ss(0.055, 0.028, w)); b.lay(dark(P), 0.9 * f * band(w, 0.0022))
    pt = 0.0995; lampsewn(b, ((X / pt) % 1 - 0.5) * pt, b.y - 0.500, k, T, 0.050); b.lay(T, k * band(b.y - 0.480, 0.0050)); b.done()
    b = cv.on('shirt'); F = (b.z > 0) * (b.u < 0.63); s = b.x * 0.72 + (b.y - 1.215) * 0.62; b.lay(dark(P), 0.8 * F * ss(-0.016, -0.004, s) * (s < 0) * (b.y > 1.0)); b.lay(T, F * band(s, 0.0052) * (b.x < 0.115)); s2 = -b.x * 0.72 + (b.y - 1.215) * 0.62; b.lay(T, F * band(s2, 0.0052) * (b.x > 0.004)); B = (b.z < 0) * (b.u < 0.63); b.lay(T, B * band(b.y - 1.302, 0.0050)); b.done()
    b = cv.on('slv'); u = (b.u * 6) % 1 - 0.5; b.lay(T, 0.95 * ss(0.945, 0.965, b.v)); b.lay(T, band(b.v - 0.665, 0.018)); [b.lay(T, (np.hypot((u - dx) * 1.0 / wd, (b.v - 0.55 + abs(dx) * 0.25) / 0.085) < 1) * 1.0) for dx, wd in ((0, 0.065), (0.16, 0.055), (-0.16, 0.055))]; b.done()
    b = cv.on('boot'); b.lay(T, band(b.y - 0.064, 0.0030)); [b.lay(T, (b.z > 0.10) * (np.hypot((np.abs(b.x) - 0.100 - dx) / 0.006, (b.z - 0.138) / 0.011) < 1)) for dx in (-0.013, 0, 0.013)]; b.done(); b = cv.on('hair', chart=True); b.done()


deep('flicker', dict(skin=0x92BC90, hair=0x74B488, ch=dict(shirt=0x6A3A76, slv=0x6A3A76, dress=0x6A3A76, belt=0x7C4688, sash=0x7C4688, boot=0x6A3A5E, sole=0x4E2C48, scalp=0x4E8A64, gold=0xE0A840), own=dict(cool(0x92BC90, 0x78A0B0), hroot=0x3E7A58, hdark=0x58986E, hlight=0x9ADAA2, htip=0x8CCE9A, hridge=0xB8EEB8), stitch=0x6A3A5E, silk_belt=True, placket=False, gown_y=0.470, face=lambda b, c, cv: (lights(b, BROW + UNDER, 0x9CFFC4), cheeks(b, dict(c, skin=0xC88A8A), 0.22)), more=flicker_more), 0xF0C48A, 0x9A6A3A)


# ================================================================================================= Wick
class Wick(Deep):
    """he looks for storm glass, and tells you about it with both arms"""
    PARTS = 'head fins swept neck vest collar bare_arms hands legs_ wraps_ feet_ tunic belt_ sash2 satchel_ bits'
    GOWN = BARE_ARMS = True; FIT_Y = tall(1.640, 1.240, 1.070, 0.575, 1.570); GIRTH = girth(1.10, 1.06, 1.30, 1.34, 0.86); HEAD, CHIN = (1.08, 1.02, 1.0), 1.636; JAW = 0.30
    ARM = (0.184, 1.552, 0.296, 0.262, 1.86, 1.30); LEG = (0.100, 0.130, 1.20, 1.18); COLLAR = 0.238; EXTRA = [*HAIRS, SACK]
    FACE = dict(eye=(0.0390, 1.5265, 0.0265, 0.0205), mouth=(1.4610, 0.0410), brow=0.0360, browW=1.5, iris=(0x8a4a06, 0xffc23a), line=0x1e2440, brows=0x2E3A5E)
    def swept(self):
        self.under(1.05); self.crest(1.25, self.r(6, 8), 0.040, 26); L = []
        for s, S in ((1, 'hairL'), (-1, 'hairR')): L += [([(s * 22, 46, 1.02), (s * 34, 58, 1.24), (s * 62, 64, 1.40), (s * 110, 58, 1.44), (s * 146, 46, 1.62)], 0.040, 0.45, 'hairT'), ([(s * 58, 30, 1.01), (s * 80, 34, 1.18), (s * 108, 32, 1.26), (s * 136, 22, 1.32), (s * 152, 18, 1.52)], 0.040, 0.42, S), ([(s * 82, 12, 1.00), (s * 104, 10, 1.14), (s * 128, 2, 1.20), (s * 150, -8, 1.26), (s * 162, -10, 1.42)], 0.038, 0.42, S), ([(s * 110, -8, 1.00), (s * 132, -12, 1.13), (s * 152, -22, 1.17), (s * 166, -30, 1.30)], 0.036, 0.42, 'hairB')]
        self.locks(L, wide=0.40, sharp=1.4, k0=0.6, rows=self.r(6, 10))
    def high_collar_(self): self.high_collar()
    def legs_(self): self.gathered(0.315, 1.06)
    def wraps_(self): self.wraps(0.110, 0.318)
    def feet_(self): self.sandals()
    def tunic(self): self.gown(0.520, 0.90, waves=6)
    def belt_(self): self.strap_belt(((1.018, -0.002), (1.020, 0.0070), (1.004, 0.0125), (0.978, 0.0135), (0.952, 0.0100), (0.952, -0.002)), a=0.1290, f=0.1020, bk=0.1010)
    def sash2(self):
        """leather over the silk, worn low"""
        n = len(self.b.parts); self.strap_belt(((0.962, 0.004), (0.964, 0.0150), (0.950, 0.0175), (0.926, 0.0175), (0.914, 0.0150), (0.916, 0.004)), a=0.1310, f=0.1050, bk=0.1040); self.b.parts[n:] = [(q + '2' if q.startswith('belt') else q, 'strap' if c == 'belt' else c) for q, c in self.b.parts[n:]]; self.buckle(V(0.040, 0.940, 0.128), size=1.15) if False else None
    def satchel_(self): self.satchel(-1, V(0.160, 0.900, 0.030), (0.024, 0.044, 0.046))
    def bits(self):
        """storm glass on three cords, each with a bit of the storm still in it"""
        sk, b = self.sk, self.b
        for i, (x, l) in enumerate(((0.052, 0.105), (0.084, 0.150), (0.112, 0.115))): a = self.lap(x, 0.930, 0.024); e = a + V(0.004, -l + 0.040, 0.012); p = tube([a, e], 0.0030, C=4, up=(0, 0, 1)); b.grid(f'sash{1 + i}', p, self.skirt_w(p.P), 'rope', CLOTH, group=180 + i); P = [e + V(0, 0.006, 0), e, e + V(0, -0.016, 0), e + V(0, -0.044, 0), e + V(0, -0.062, 0)]; p = tube(P, [0.004, 0.008, 0.0165, 0.0130, 0.0008], C=6, up=(0, 0, 1), R=5); b.grid(f'sash{4 + i}', p, self.skirt_w(p.P), 'glass', LIT, group=184 + i)
    CHART = dict(dress=(560, 230))


def wick_more(cv, c):
    N, T = 0x2C3560, 0xDCA040; b = cv.on('dress'); X = np.arctan2(b.x, b.z) * 0.19; k = (b.v < 0.94) * 1.0; f = (b.z > 0) * k; b.lay(T, k * band(b.y - 0.531, 0.0062)); sl = np.abs(X + 0.030); b.lay(T, f * band(sl - 0.010, 0.0042)); b.lay(dark(N, 1.3), f * (sl < 0.0055))
    for s in (1, -1): [b.lay(T, f * b.stroke(curve(*[(-0.030 + s * (0.020 + x), 0.545 + y) for x, y in q]), [0.0036, 0.0036, 0.0012], X, b.y, 0.7)) for q in (((0.0, 0.052), (0.050, 0.030), (0.092, 0.004)), ((0.052, 0.030), (0.062, 0.050), (0.042, 0.054), (0.040, 0.040)))]
    b.done(); b = cv.on('shirt'); F = (b.z > 0) * (b.u < 0.63); d = np.abs(b.x) - np.interp(b.y, [1.06, 1.16, 1.30], [0.0, 0.014, 0.060]); b.lay(T, F * band(d - 0.004, 0.0046) * (b.y > 1.055)); b.lay(dark(N, 1.2), F * band(b.x, 0.0014) * (b.y < 1.055)); b.lay(T, F * b.stroke(curve((0.050, 1.215), (0.082, 1.200), (0.088, 1.168), (0.066, 1.166), (0.070, 1.182)), [0.0036, 0.0036, 0.0030, 0.0012], np.abs(b.x), b.y, 0.7)); b.done()
    b = cv.on('collar'); b.lay(T, 0.95 * ss(0.80, 0.86, b.v)); b.done(); b = cv.on('sandal'); b.fill(0x6E4430); b.lay(0x4A2A1E, 0.7 * np.maximum(ss(0.2, 0.05, b.v), ss(0.8, 0.95, b.v))); b.done()
    b = cv.on('hem'); q = (b.v * 6 + b.u * 2 * 1.0) % 1; b.lay(0xA88E70, 0.85 * band(q - 0.5, 0.045)); b.lay(0xFFF4DA, 0.5 * band(q - 0.75, 0.12)); b.done(); b = cv.on('glass', chart=True); b.lay(0xFFFFFF, 0.85 * (np.abs((b.u * 6) % 1 - 0.5) < 0.12)); b.lay(0x3E9AD0, 0.6 * ((b.u * 6) % 2 < 1)); b.done(); b = cv.on('arm'); b.done()


deep('wick', dict(skin=0x7C86AE, hair=0x82AEDC, ch=dict(shirt=0x2C3560, sleeve=0x2C3560, collar=0x2C3560, dress=0x2C3560, trousers=0x4A302C, hem=0xE2CDA8, belt=0xD9622A, sash=0xD9622A, sole=0x4E3024, scalp=0x5A7EB0, glass=0xA8E4FA, gold=0xDCA040), own=dict(cool(0x7C86AE, 0x5A5AA0), hroot=0x4E74A8, hdark=0x6890C4, hlight=0xB4DAF8, htip=0xA6D0F2, hridge=0xD8F0FF), silk_belt=True, bare=True, placket=False, gown_y=0.520, low=0.36, mud=False, face=lambda b, c, cv: lights(b, BROW + UNDER + ((0.0640, 1.5060, 0.0020), (0.0330, 1.6000, 0.0020)), 0xFFC83C, 0xFFF3B8), more=wick_more), 0xF0C08C, 0x9A5E3C)


# ================================================================================================= Dim
class Dim(Deep):
    """small, and mostly hood"""
    PARTS = 'head fins strands hood neck shirt_ bells_ bare_arms hands smock legs_ boots'
    GOWN = True; FIT_Y = tall(0.900, 0.680, 0.565, 0.300, 0.866); GIRTH = girth(1.00, 1.14, 0.98, 0.88); HEAD, CHIN = (1.18, 1.04, 1.0), 0.896
    ARM = (0.110, 0.852, 0.160, 0.142, 0.78, 0.84); LEG = (0.072, 0.084, 0.74, 0.92); EXTRA = [*HAIRS, ('hairG', 'head', hp(38, -46, 1.6), 'head'), ('hairH', 'head', hp(-38, -46, 1.6), 'head')]
    FACE = dict(eye=(0.0415, 1.5225, 0.0310, 0.0310), mouth=(1.4610, 0.0270), brow=0.0420, browW=0.9, iris=(0x6a2a9a, 0xe29aff), line=0x4a2450, brows=0xC8668E)
    def fit(self, P, name, arm=None):
        if name[:3] == 'fin' and name[3:4].isdigit():       # hers hang, under the edge of the hood
            P = np.asarray(P, float); s = np.sign(P[..., 0]); x, y = np.abs(P[..., 0]) - 0.076, P[..., 1] - 1.534; c, k = math.cos(0.95), math.sin(0.95); P = np.stack([s * (0.086 + 0.78 * (x * c + y * k)), 1.500 + 0.78 * (y * c - x * k), P[..., 2] * 0.8 + 0.066], -1)
        return super().fit(P, name, arm)
    def strands(self):
        self.under(1.06); L = [([(12, 50, 1.03), (-6, 42, 1.20), (-26, 28, 1.23), (-44, 10, 1.22), (-52, 2, 1.32)], 0.034, 0.5, 'hairF'), ([(16, 50, 1.03), (10, 38, 1.21), (-2, 26, 1.23), (-14, 16, 1.24), (-20, 12, 1.32)], 0.026, 0.5, 'hairF'), ([(14, 50, 1.03), (30, 40, 1.20), (46, 24, 1.23), (56, 6, 1.24), (58, -4, 1.34)], 0.032, 0.5, 'hairF')]
        for s, S, n in ((1, 'hairL', 'hairG'), (-1, 'hairR', 'hairH')): L += [([(s * 36, 42, 1.03), (s * 48, 22, 1.21), (s * 52, -6, 1.23), (s * 50, -32, 1.32), (s * 46, -48, 1.60), (s * 40, -58, 2.10), (s * 36, -64, 2.70), (s * 40, -66, 3.10)], 0.034, 0.5, n), ([(s * 48, 34, 1.03), (s * 60, 10, 1.20), (s * 62, -18, 1.24), (s * 58, -42, 1.46), (s * 54, -57, 1.96), (s * 52, -64, 2.50), (s * 56, -65, 2.84)], 0.036, 0.5, n)]
        self.locks(L, wide=0.30, sharp=1.4, k0=0.4, rows=self.r(9, 15))
    def bells_(self): self.bells(0.470, 0.080)
    def smock(self): self.gown(0.400, 0.86, waves=6)
    def legs_(self): self.trousers([(0.765, 0.0830, 0.093, 0.098), (0.690, 0.0800, 0.084, 0.086), (0.600, 0.0720, 0.074, 0.074), (0.468, 0.0640, 0.068, 0.068), (0.330, 0.0580, 0.060, 0.062), (0.270, 0.0540, 0.056, 0.060)])
    CHART = dict(dress=(600, 230))


def dim_more(cv, c):
    P, T = 0x6A3E86, 0xE0B07C; b = cv.on('dress'); X = np.arctan2(b.x, b.z) * 0.19; k = (b.v < 0.94) * 1.0; pt = 0.0597; b.lay(T, k * band(b.y - 0.414, 0.0042)); b.lay(T, k * band(b.y - 0.440 - 0.0, 0.0024)); q = np.abs(((X + 0.0) / 0.298) % 1 - 0.5) * 0.298; d = q + np.abs(b.y - 0.462); b.lay(T, k * band(d - 0.030, 0.0034)); b.lay(T, k * (d < 0.010)); [b.lay(T, 0.7 * k * band(np.abs(X) - x0, 0.0010) * (np.abs((b.y * 55) % 1 - 0.5) < 0.28) * (b.y > 0.45)) for x0 in (0.105, 0.210)]; del pt; b.done()
    b = cv.on('hood', chart=True); v, u = b.v, b.u; n = cv.noise(u * 7, v * 6, 1); b.lay(dark(P), 0.5 * ss(0.44, 0.35, n)); b.lay(light(P), 0.35 * ss(0.60, 0.68, n)); b.lay(dark(P, 1.4), 1.0 * (v < 0.17)); b.lay(T, band(v - 0.262, 0.0095)); b.lay(T, band(v - 0.330, 0.0055)); d = np.abs(u - 0.5) * 0.62 + np.abs(v - 0.300) * 0.32; b.lay(T, (v > 0.18) * band(d - 0.022, 0.0040)); d = np.abs(u - 0.5) * 0.62 + np.abs(v - 0.90) * 0.30; b.lay(T, band(d - 0.026, 0.0040)); b.done()
    b = cv.on('slv'); O = (b.v < 0.80) * 1.0; b.lay(dark(P, 1.4), 1 - O); b.lay(T, O * band(b.v - 0.745, 0.012)); b.lay(T, O * band(b.v - 0.640, 0.007)); q = np.abs((b.u * 6) % 1 - 0.5); d = q * 0.5 + np.abs(b.v - 0.692) * 1.6; b.lay(T, O * band(d - 0.060, 0.012)); b.done()
    b = cv.on('shirt'); F = (b.z > 0) * (b.u < 0.63); d = np.abs(b.x) - np.interp(b.y, [1.19, 1.31], [0.0, 0.050]); b.lay(T, F * band(d - 0.004, 0.0048) * (b.y > 1.185)); b.done()


deep('dim', dict(skin=0xC6A4DC, hair=0xF08AB0, ch=dict(shirt=0x6A3E86, slv=0x6A3E86, dress=0x6A3E86, hood=0x6A3E86, trousers=0x5A3450, boot=0x7A3E5A, boottop=0x86465E, sole=0x4A2A3E, scalp=0xC45E8A), own=dict(cool(0xC6A4DC, 0xE07AB0), hroot=0xB4507E, hdark=0xD46E98, hlight=0xFFB4CC, htip=0xFFA6C4, hridge=0xFFD2DE), stitch=0xB07A8A, placket=False, gown_y=0.400, low=0.30, mud=False, face=lambda b, c, cv: (cheeks(b, dict(c, skin=0xF08AB0), 0.75), lights(b, BROW[1:4] + UNDER[1:4], 0xFFC4F0)), more=dim_more), 0xE8B8DC, 0xA86A9E)


# ================================================================================================= Brakka
class Brakka(Deep):
    """she hits things until they are something else; the beard is hers and she grew it"""
    PARTS = 'head stubble big_ beard_ neck vest bare_arms glove hands legs_ boots work braces_ belt_ buckle_'
    BARE_ARMS = True; FIT_Y = tall(1.740, 1.310, 1.120, 0.600, 1.680); GIRTH = girth(1.42, 1.46, 1.74, 1.72, 0.92); HEAD, CHIN = (1.12, 1.06, 1.02), 1.736; JAW = 0.40; CHEEK = 0.4
    ARM = (0.246, 1.660, 0.312, 0.270, 2.30, 1.50); LEG = (0.122, 0.158, 1.56, 1.40); EXTRA = [('beard', 'head', V(0, 1.425, 0.070), 'head'), ('hairG', 'beard', V(0.0, 1.330, 0.130), 'head'), ('hairL', 'head', hp(100, -20, 1.10), 'head'), ('hairR', 'head', hp(-100, -20, 1.10), 'head')]
    FACE = dict(eye=(0.0390, 1.5265, 0.0250, 0.0165), mouth=(1.4600, 0.0420), brow=0.0340, browW=1.7, iris=(0x5a2a10, 0xc8782a), line=0x3a1a10, brows=0xE0641E)
    LAP = [(0.40, 0.222, 0.156), (0.55, 0.206, 0.150), (0.70, 0.188, 0.142), (0.80, 0.172, 0.134), (0.90, 0.150, 0.120), (0.975, 0.134, 0.108)]
    def big_(self): self.big_nose(1.0, 1.24)
    def beard_(self):
        self.whiskers(1.0, 0.036, round_=0.6); self.tache(58, -50, 0.014, 4, 1.44); sk, b = self.sk, self.b
        # one thick plait down the middle in three iron rings, one from each jaw thrown back over the shoulder
        self.plait([(0, 1.430, 0.112), (0, 1.392, 0.146), (0, 1.330, 0.156), (0, 1.265, 0.156), (0, 1.200, 0.150), (0, 1.150, 0.146)], 0.036, ['beard', 'hairG'], name='beard7', tie=False)
        for i, (y, z, r) in enumerate(((1.380, 0.148, 0.040), (1.212, 0.151, 0.033))): g = self.ring(V(0, y, z), V(0, -1, 0), [(-0.013, r * 0.7), (-0.011, r), (0.011, r), (0.013, r * 0.7)], self.r(9, 14)); b.grid(f'beardR{i}', g, solid(sk, g.P, 'beard' if i == 0 else 'hairG'), 'iron', CLOTH, group=96 + i)
        for s, S in ((1, 'L'), (-1, 'R')):
            self.plait([(s * 0.098, 1.500, 0.030), (s * 0.128, 1.440, 0.036), (s * 0.150, 1.385, 0.030), (s * 0.150, 1.345, -0.030), (s * 0.120, 1.350, -0.090), (s * 0.075, 1.372, -0.118), (s * 0.01, 1.376, -0.126)], 0.036, ['head', 'hair' + S, 'chest'], name='beard' + S, tie=False)
    def glove(self): self.armband(0.318, 0.462, 0.0400, 'bracer', sides='L'); [self.armband(a, a + 0.022, 0.0445, 'strap', f'bangle{i}', sides='L', group=18 + 2 * i) for i, a in enumerate((0.340, 0.400))]
    def legs_(self): self.gathered(0.285, 1.10)
    def work(self): self.apron_(0.954, 0.470, 0.132, 0.172)
    def braces_(self):
        sk, b = self.sk, self.b
        for s in (1, -1): p = tube([torso_at(s * 0.092, 0.990, True, 0.010), torso_at(s * 0.084, 1.150, True, 0.010), torso_at(s * 0.078, 1.245, True, 0.010), V(s * 0.082, 1.314, 0.010), V(s * 0.080, 1.318, -0.030), torso_at(s * 0.060, 1.250, False, 0.010), torso_at(-s * 0.030, 1.110, False, 0.010), torso_at(-s * 0.092, 0.990, False, 0.010)], 0.0190, 0.0052, C=5, up=(0, 0.35, 1), R=self.r(12, 22), n=1.6); b.grid(f'sling{20 + (s > 0)}', p, torso_w(sk, p.P), 'strap', CLOTH, group=192 + (s > 0)); q = torso_at(s * 0.084, 1.200, True, 0.017); p = rbox(q, (0.022, 0.020, 0.006), None, 5.0, 12, 0.2, 'low'); b.grid(f'sling{24 + (s > 0)}', p, torso_w(sk, p.P), 'gold', GOLD, group=196 + (s > 0), v=(0.3, 0.6))
    def belt_(self): self.strap_belt(((1.022, -0.002), (1.024, 0.0090), (1.006, 0.0125), (0.972, 0.0125), (0.952, 0.0090), (0.954, -0.002)), a=0.1310, f=0.1060, bk=0.1030)
    def buckle_(self): self.buckle(size=1.5)
    CHART = dict(pony=(260, 240), apron=(330, 250), shirt=(560, 230))


def brakka_more(cv, c):
    b = cv.on('iron', chart=True); b.lay(0x3A3E4A, 0.8 * np.maximum(ss(0.30, 0.20, b.v), ss(0.70, 0.80, b.v))); b.lay(0xB8C0CC, 0.8 * (np.hypot((b.u * 7) % 1 - 0.5, (b.v - 0.5) * 2.0) < 0.26)); b.done(); b = cv.on('boot'); b.lay(0x8E929C, 1.0 * (b.z > 0.086)); b.lay(0xC6CCD6, 0.8 * (b.z > 0.09) * ss(0.5, 0.95, b.n[:, 1])); b.lay(0x3A2A28, 0.9 * band(b.z - 0.086, 0.0020)); b.done()
    b = cv.on('apron'); x, y = b.x, b.y; T = 0x9A6238; e = np.minimum(b.u, 1 - b.u); b.lay(T, ss(0.060, 0.052, e)); b.lay(T, ss(0.955, 0.962, b.v)); b.lay(0xD8A868, 0.9 * (np.hypot((y * 22) % 1 - 0.5, (e - 0.030) * 9) < 0.18)); b.lay(0x2A1814, 0.8 * band(e - 0.058, 0.003)); b.done()
    b = cv.on('head', 'arm', 'shirt'); n = b.noise(16, 2); b.lay(0x5A3028, 0.40 * ss(0.66, 0.74, n) * (b.v < 2) * np.where(cv.chart[cv.part[b.m]] == 'shirt', (b.u > 0.638) * 1.0, 1.0)); b.done()


deep('brakka', dict(skin=0x9A6048, hair=0xF07A2A, ch=dict(shirt=0x43302C, sleeve=0x43302C, trousers=0x46302E, apron=0x54382A, tie=0x5E3C28, belt=0xE0662A, bracer=0x4A2C22, strap=0x7A4A2C, iron=0x6A7080, boot=0x5E3A2A, boottop=0x7A4E34, gold=0xD8A048), own=dict(hroot=0xB8480E, hdark=0xD8601A, hlight=0xFFAC5A, htip=0xFF9A48, hridge=0xFFCC90), apron_leather=True, bare=True, placket=False, plait=7, low=0.34, mud=False, shaved=0.03, face=lambda b, c, cv: (cheeks(b, c, 0.5), lines(b, c, [(0.0050, 1.5510), (0.0080, 1.5630)], [0.0010, 0.0005], 0.8), lines(b, c, [(0.004, 1.5830), (0.026, 1.5860), (0.048, 1.5800)], [0.0010, 0.0013, 0.0003], 0.5)), more=brakka_more, nose_red=0.5), 0, 0)


CAST.update(mote=Mote, flicker=Flicker, wick=Wick, dim=Dim, brakka=Brakka)
