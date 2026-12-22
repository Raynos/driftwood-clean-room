"""fighters.py: the rest of those who fight Kit (V3, lane hero): the powder monkey (`gunner`), the gull corsair (`corsair`),
the Maelstrom marine (`marine`), the drowned sentinel (`sentinel`) and the coral golem (`golem`).

The pictures: docs/v3/art/cast/<name>.jpg. The first two are the wardrobe's (wardrobe.py); the two in armour have no head,
only a helmet with a dark inside and two lamps in it; the golem is boulders on the same bones, with light in the gaps.
"""
import math

import numpy as np

import hero_sculpt as H
from cast import CAST, Fitch
from cast_paint import button
from captains import Scuttle
from folk_paint import cheeks, dark, light, lines, mix, shaven, wears
from hero_paint import band
from hero_sculpt import CLOTH, GOLD, HAIR, hp, rbox, rx, ry, rz, torso_at, torso_r
from mesh import Piece, TAU, V, chain, solid, ss, tube, unit
from paint import curve
from pirates import ragged
from pirates_paint import body, dirt
from villagers import coat, girth, tall
from wardrobe import HAIRS, LIT, SASH, Wardrobe

GOLDS = (0xB9801F, 0xE9B23C, 0xFFE9A4)


class Fighter(Wardrobe):
    """what armour needs"""
    def loft(self, name, rows, chart, mark=CLOTH, group=None, C=None, W=None, ribs=None, v=(0, 1), z0=-0.010):
        """rings one over another: (height in front, height behind, half width, how far in front, how far behind)"""
        C = C or self.r(14, 24); th = np.arange(C) / C * TAU; c, s = np.cos(th), np.sin(th); w = ss(0.12, 0.52, c); P = []
        for i, (yf, yb, a, f, bk) in enumerate(rows): k = 1.0 if ribs is None else ribs(th, i); P.append(np.stack([a * k * s, yb + (yf - yb) * w, z0 + np.where(c > 0, f, bk) * k * c], 1))
        P = np.array(P); p = Piece(P); self.b.grid(name, p, solid(self.sk, P, 'head') if W is None else W(P), chart, mark, group=group, v=v); return P

    def pauldrons(self, prof, chart='plate', ribs=0, mark=CLOTH, sq=1.0):
        """a plate on each shoulder, turned about the arm"""
        sk, b = self.sk, self.b
        for s, S in ((1, 'L'), (-1, 'R')):
            sh, d = sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)); C = self.r(12, 24) if not ribs else self.r(16, 32); p = self.ring(sh, d, prof if self.hi else prof[::2] + prof[-1:], C, sq)
            if ribs: th = np.arange(C) / C * TAU; ax = sh + d * ((p.P - sh) @ d)[..., None]; k = 1 + 0.050 * np.cos(th * ribs)[None, :, None] * np.linspace(0, 1, len(p.P))[:, None, None] ** 0.7; p.P[:] = ax + (p.P - ax) * k
            b.grid('bangle8' + S, p, self.cloth_w(p.P), chart, mark, group=108 + (s > 0))

    def barnacles(self, name, at, W, r=0.011, group=300):
        """[(place, which way is out)], each a little volcano"""
        for i, (o, d) in enumerate(at): q = r * (1.0 if i % 3 else 1.35); d = unit(np.asarray(d, float)); p = self.ring(np.asarray(o, float), d, [(-0.3 * q, 1.15 * q), (0.7 * q, 0.86 * q), (1.15 * q, 0.55 * q), (1.0 * q, 0.36 * q), (0.4 * q, 0.02 * q)], self.r(5, 7)); self.b.grid(f'{name}{20 + i}', p, W(p.P), 'shell', CLOTH, group=group + i, v=(0, 1))

    def lamps(self, at, size, name='hat', tilt=0.0):
        """eyes that are lit from inside"""
        for i, s in enumerate((1, -1)): o = V(at[0] * s, at[1], at[2]); k = rbox(o, size, rz(s * tilt), 2.0, self.r(8, 12), 0.8, 'low'); self.b.grid(f'{name}{90 + i}', k, solid(self.sk, k.P, 'head'), 'glass', LIT, group=290 + i, ink=0.0)

    def tatters(self, rows, depth, seed, gap=0.10, chart='coat', name='coat', wave_=0.030):
        """the skirts of a coat or a surcoat the sea has been at: open in front by `gap`, torn along the hem"""
        n = self.r(17, 33); j = ragged(n, seed) * depth; P = []
        def arc(y, a, f, bk, g, d, drop=0.0): t = np.linspace(g, TAU - g, n); e = 2 / 2.15; w = 1 + wave_ * np.sin(t * 8 + 0.5) * float(np.interp(y, [0.5, 0.93], [1, 0])); s_, c = np.sin(t), np.cos(t); return np.stack([(a * w - d) * np.sign(s_) * np.abs(s_) ** e, np.full(n, y) - drop, (np.where(c > 0, f, bk) * w - d) * np.sign(c) * np.abs(c) ** e], 1)
        for y, a, f, bk in rows: P.append(np.concatenate([arc(y, a, f, bk, gap, 0.0), arc(y, a, f, bk, gap + 0.012, 0.0085)[::-1]]))
        y, a, f, bk = rows[-1]; P.append(np.concatenate([arc(y, a + 0.010, f + 0.006, bk + 0.010, gap, 0.003, j), arc(y, a + 0.010, f + 0.006, bk + 0.010, gap + 0.012, 0.0055, j)[::-1]])); P = np.array(P); us = np.concatenate([np.linspace(0, 0.80, n), np.linspace(0.81, 0.99, n), [1.0]]); self.b.grid(name, Piece(P), self.skirt_w(P), chart, CLOTH, group=77, us=us)

    def weeds(self, at, bone='chest', first=0):
        """kelp that caught there and stayed: [(place, length, lean)]"""
        for i, (o, l, k) in enumerate(at): o = V(*o); self.strip(f'weed{first + i}', [o, o + V(k * 0.3, -0.35 * l, 0.008), o + V(-k * 0.2, -0.7 * l, 0.012), o + V(k * 0.5, -l, 0.010)], [0.006, 0.012, 0.011, 0.002], [bone], 'weed', 310 + first + i, up=(0.1, 0, 1), th=0.004)


def steel(cv, *parts, col=0x9A92A2, rust=0x9A6A50, k=0.5):
    """old iron: worn bright on its edges, dark in its hollows, rust in patches"""
    b = cv.on(*parts); n = b.noise(16, 2); b.lay(dark(col), 0.55 * ss(0.47, 0.36, n)); b.lay(rust, k * ss(0.60, 0.68, b.noise(22, 1))); b.lay(light(col, 1.3), 0.55 * ss(0.62, 0.70, b.noise(34, 2, (1, 0.35, 1)))); b.lay(light(col, 1.6), 0.45 * ss(0.35, 0.95, b.n[:, 1])); return b


def edged(b, col, *at, w=0.030):
    """a rolled edge at each `at` along the piece, with its own shadow"""
    for v0 in at: b.lay(light(col, 1.5), 0.9 * band(b.v - v0, w)); b.lay(dark(col, 1.2), 0.9 * band(b.v - v0 - w * 1.5, w * 0.35))


def scales(b, X, Y, k, w, h, D, L, T=None):
    """fish scales, each over the two under it"""
    q = Y / h; row = np.floor(q); u = (X / w + 0.5 * (row % 2)) % 1 - 0.5; v = q - row; d = np.hypot(u * 1.02, 1 - v) if False else np.hypot(u, (v - 1.0) * 0.86); e = d - 0.56
    b.lay(D, k * 0.55 * ss(0.35, 0.0, 1 - v) * (e < 0)); b.lay(L, k * 0.55 * band(e + 0.10, 0.045)); b.lay(D, k * 0.95 * band(e, 0.035)); b.lay(D, k * 0.7 * (e > 0.03)); T is not None and b.lay(T, k * 0.5 * band(u, 0.03) * (v < 0.7) * (e < 0))


# ================================================================================================= the powder monkey
class Gunner(Fighter):
    """twelve, no eyebrows to speak of by Friday, and delighted about it"""
    PARTS = 'head thatch hat_ goggles_ neck vest collar bare_arms gloves hands gathered_ shins socks shoes buckles rags_ waist sling_ bombs'
    FIT_Y = tall(1.300, 0.985, 0.855, 0.455, 1.250); GIRTH = girth(0.88, 0.82, 0.86, 0.86); HEAD, CHIN = (1.14, 1.0, 1.0), 1.298; BARE_ARMS = SHOES = True; LOW = 0.44
    ARM = (0.120, 1.236, 0.230, 0.200, 0.84, 1.00); LEG = (0.082, 0.104, 0.90, 1.06); COLLAR = -0.074
    EXTRA = [*HAIRS]; FACE = dict(eye=(0.0400, 1.5265, 0.0300, 0.0275), mouth=(1.4630, 0.0420), brow=0.0370, browW=1.35, iris=(0x5a2208, 0xe08a36), line=0x30140e, brows=0x8A3A16, mark='gap')
    CHART = dict(bomb=(120, 90), tails=(300, 90))
    def thatch(self):
        self.under(1.03); self.short(0.040, 0.22, -8); k = dict(wide=0.32, sharp=1.3, k0=0.4, rows=self.r(7, 11))
        self.locks([([(-34, 44, 1.03), (-30, 26, 1.24), (-22, 10, 1.26), (-14, 0, 1.34)], 0.030, 0.5, 'hairF'), ([(8, 46, 1.03), (4, 28, 1.25), (6, 12, 1.27), (14, 4, 1.36)], 0.030, 0.5, 'hairF'), ([(-52, 40, 1.03), (-58, 22, 1.26), (-70, 8, 1.40), (-84, 6, 1.66)], 0.030, 0.5, 'hairR'), ([(50, 40, 1.03), (60, 20, 1.26), (72, 4, 1.42), (86, 2, 1.68)], 0.030, 0.5, 'hairL')], **k)
    def hat_(self):
        self.straw(0.212, 7, V(0, 1.616, -0.022), 1.05, 24, sag=0.010, seed=8, rag=0.26)
        self.locks([([(-30, 50, 1.20), (-38, 58, 1.60), (-46, 66, 1.86), (-66, 70, 2.06), (-92, 64, 2.14)], 0.030, 0.5, 'hairT'), ([(-46, 46, 1.20), (-62, 48, 1.56), (-78, 50, 1.76), (-96, 42, 1.90)], 0.024, 0.5, 'hairT')], wide=0.35, sharp=1.3, k0=0.4, rows=self.r(7, 11))       # what will not be kept under it
    def goggles_(self): self.goggles(V(0, 1.700, 0.110), 0.042, 0.032, -42)
    def gathered_(self): self.gathered(0.400, 1.06)
    def gloves(self): self.armband(0.420, 0.462, 0.0350, 'bracer', v=(0, 1))
    def socks(self):
        """one up, one down"""
        sk, b = self.sk, self.b
        for s, S, pr in ((1, 'L', [(0.140, 0.040), (0.150, 0.052), (0.168, 0.049), (0.182, 0.056), (0.198, 0.050), (0.214, 0.055), (0.222, 0.046)]), (-1, 'R', [(0.140, 0.038), (0.170, 0.042), (0.220, 0.045), (0.262, 0.048), (0.280, 0.052), (0.290, 0.050), (0.288, 0.040)])):
            p = self.ring(V(s * 0.0985, 0, -0.012), V(0, 1, 0), pr, self.r(9, 16)); b.grid('hem' + S, p, self.trouser_w(p.P), 'hem', CLOTH, group=46 if s > 0 else 47)
    buckles = Scuttle.buckles
    def rags_(self):
        """the tails of the waistcoat, what the last fuse left of them"""
        at = lambda y0, g: lambda t, k, d=0.0: V((0.132 + g - k) * math.sin(t), y0 - d, (0.106 + g - k) * math.cos(t)); C = self.r(18, 32); keep = self.b.grid
        self.rag('tails', at(0.985, 0.002), at(0.880, 0.026), 0.075, 47, 'tails', self.skirt_w, C, group=55)
    def waist(self): self.strap_belt(((0.998, -0.002), (1.000, 0.0070), (0.992, 0.0130), (0.950, 0.0130), (0.940, 0.0080), (0.942, -0.002)), a=0.1300, f=0.1010, bk=0.1010); self.buckle(V(0, 0.971, 0.116), 1.15)
    def sling_(self): self.sling(-1, 0.0170, 0.985, grow=0.0110)
    def bombs(self):
        """six, on the grounds that five might not do"""
        sk, b = self.sk, self.b; P, O = self.sling_line(-1, 0.985, grow=0.0110, n=64); W = lambda Q: self.cloth_w(Q)
        for i, a in enumerate((4, 10, 16, 48, 54, 60) if self.hi else (5, 13, 50, 58)):
            o = P[a] + O[a] * 0.026; k = rbox(o, (0.0270, 0.0270, 0.0270), None, 2.0, self.r(8, 12), 0.9, None if self.hi else 'low'); b.grid(f'sling{20 + i}', k, W(k.P), 'bomb', CLOTH, group=330 + i, v=(0, 0.98)); t = unit(V(0, 1, 0) + O[a] * 0.7); g = self.ring(o + t * 0.022, t, [(-0.004, 0.0040), (-0.002, 0.0120), (0.006, 0.0120), (0.012, 0.0060), (0.024, 0.0030), (0.025, 0.0004)], self.r(6, 8)); b.grid(f'sling{30 + i}', g, W(g.P), 'gold', GOLD, group=340 + i)


def torn_vest(b, X, Y, k, x, col, edge):
    """a waistcoat over the stripes: open in front, faced, scorched"""
    F = b.z > 0; d = np.abs(b.x) - np.interp(Y, [0.97, 1.10, 1.25], [edge * 1.05, edge, edge * 1.15]); on = k * np.where(F, ss(-0.0012, 0.0012, d), 1.0); D = dark(col); b.lay(col, on); b.lay(D, 0.60 * on * ss(0.45, 0.36, b.noise(15, 2))); b.lay(light(col), 0.45 * on * ss(0.60, 0.68, b.noise(20, 1))); b.lay(dark(col, 1.4), 0.9 * k * F * band(d, 0.0018)); b.lay(light(col, 1.5), 0.7 * on * F * band(d - 0.0085, 0.0010) * (np.abs((Y * 110) % 1 - 0.5) < 0.32)); b.lay(0x3A2420, 0.6 * on * ss(0.66, 0.74, b.noise(11, 3))); return on, d


def gunner_more(cv, c):
    V_ = 0xB9502A; b = cv.on('shirt'); a, X, Y, k = body(b); on, d = torn_vest(b, X, Y, k, b.x, V_, 0.056); [button(b, k * (b.z > 0) * (b.x > 0), b.x, Y, 0.070, y0, 0.0062, GOLDS) for y0 in (1.215, 1.150, 1.085)]
    b.lay(0x3A2420, 0.35 * (1 - k) * ss(0.60, 0.70, b.noise(18, 2))); b.done()
    b = cv.on('tails'); b.lay(dark(V_), 0.6 * ss(0.45, 0.36, b.noise(16, 2))); b.lay(0x3A2420, 0.75 * ss(0.60, 0.95, b.v)); b.lay(light(V_), 0.4 * ss(0.60, 0.68, b.noise(20, 1))); b.done()
    b = cv.on('palm'); b.fill(0x6A3E30); b.lay(0x4A2A22, 0.6 * ss(0.45, 0.36, b.noise(40, 1))); b.lay(0xA86E50, 0.4 * ss(0.4, 1, b.n[:, 1])); b.done(); b = cv.on('index', 'fingers', 'thumb'); g = ss(0.76, 0.72, b.v); b.lay(0x6A3E30, g); b.lay(0x3E221C, 0.9 * band(b.v - 0.74, 0.012)); b.done()
    b = cv.on('hem'); b.fill(0xE8D8C2); b.lay(0xBDA48E, 0.8 * (np.abs((b.u * 26) % 1 - 0.5) < 0.17)); b.lay(0xBDA48E, 0.6 * ss(0.44, 0.34, b.noise(26, 1))); b.done()
    b = cv.on('bomb', chart=True); b.lay(0x5A5668, 0.8 * ss(0.62, 0.90, b.v) * ss(0.75, 0.35, np.abs((b.u * 2) % 1 - 0.4) * 2)); b.lay(0x1A161E, 0.6 * ss(0.4, 0.1, b.v)); b.done()
    b = cv.on('arm'); b.lay(0x5A3A30, 0.30 * ss(0.58, 0.68, b.noise(16, 2))); b.done()
    b = cv.on('hat0'); b.lay(0x3A2420, 0.75 * ss(0.62, 0.72, b.noise(9, 5)) * ss(0.25, 0.42, b.v)); b.done(); b = cv.on('hat1'); b.fill(0x5E3828); b.done()


def gunner_face(b, c, cv):
    f = (b.z > 0.02).astype(float); cheeks(b, c, 0.40)
    for x, y, r, k in ((0.066, 1.508, 0.017, 0.55), (-0.058, 1.494, 0.015, 0.50), (-0.030, 1.588, 0.020, 0.35), (0.026, 1.446, 0.011, 0.35)): b.lay(0x5A3A34, k * f * ss(1.1, 0.5, np.hypot((b.x - x) / r, (b.y - y) / (r * 0.6)) + 0.5 * (b.noise(40, 4) - 0.5)))


wears('gunner', dict(skin='sun', hair=0xE0601E, ch=dict(shirt=0xF0DFC4, collar=0xB9502A, sleeve=0xB9502A, trousers=0x6E625C, hem=0xE8D8C2, boot=0x6A3E2A, sole=0x3E2A24, belt=0x5E3828, strap=0x5E3828, straw=0xDDB878, ribbon=0x5E3828, bomb=0x2C2830, tails=0xB9502A, bracer=0x6A3E30, glass=0x7A6A8E), bare=True, stripe=0xC2473A, pitch=0.052, placket=False, low=0.40, patches=((0.150, 0.640, 0x7A4A6E),), face=gunner_face, more=gunner_more), )


# ================================================================================================= the gull corsair
class Corsair(Fighter):
    """what a gull would wear if it had the money, and the manners to match"""
    PARTS = 'head stubble crest_ cap_ neck shirt_ coat_sleeves collar_ lapels flare mantle arms hands breeches boots sash_ earrings cord'
    FIT_Y = tall(1.600, 1.222, 1.070, 0.580, 1.534); GIRTH = girth(0.96, 0.90, 1.06, 1.12, 0.8); HEAD, CHIN = (1.02, 0.92, 1.0), 1.598; JAW = 0.05
    ARM = (0.160, 1.518, 0.286, 0.256, 1.04, 1.06); LEG = (0.092, 0.114, 1.0, 1.04); COLLAR = 0.200; SKIRT = 1.0
    EXTRA = [('hairT', 'head', hp(40, 72, 1.05), 'head'), ('hairF', 'head', hp(-8, 50, 1.10), 'head'), ('hairB', 'head', hp(175, 0, 1.10), 'head'), *SASH]
    FACE = dict(eye=(0.0385, 1.5270, 0.0255, 0.0135), mouth=(1.4605, 0.0400), browW=1.35, brow=0.0250, iris=(0x5a2a0e, 0xd89a40), line=0x2a1418, brows=0x4A3038)
    CHART = dict(mantle=(300, 200), coat=(620, 270), lapel=(90, 140), cap_=(170, 70), cord=(120, 24))
    coat_sleeves = lambda self: (self.long_sleeves(1.02, False, 0.345), self.turned())
    lapels, skirts = Fitch.lapels, Fitch.skirts
    def turned(self):
        sk, b = self.sk, self.b
        for s, S in ((1, 'L'), (-1, 'R')): sh = sk.at('arm' + S); d = unit(sk.at('fore' + S) - sh); p = self.ring(sh, d, [(0.312, 0.0480), (0.314, 0.0600), (0.322, 0.0640), (0.388, 0.0620), (0.396, 0.0570), (0.388, 0.0400)], self.r(10, 18)); b.grid('cuff' + S, p, chain(sk, p.P, ['fore' + S, 'twist' + S], 0.04), 'sleeve', CLOTH, group=73 if s > 0 else 74)
    def arms(self): self.bare_arms()
    def flare(self):
        """the coat swings wide of his boots"""
        g = self.b.grid
        def wide(name, p, W, *a, **k): f = 1 + 0.34 * np.clip((0.95 - p.P[..., 1:2]) / 0.47, 0, 1); p.P[:] = p.P * np.concatenate([f, np.ones_like(f), f], -1); return g(name, p, W, *a, **k)
        self.b.grid = wide; self.skirts(); del self.b.grid
    def crest_(self):
        """a gull's own crest, one size up"""
        L = []
        rows = [((0, 34), (2, 50, 1.40), (8, 50, 1.78), (22, 34, 2.02), 0.034), ((0, 56), (0, 78, 1.56), (180, 88, 2.10), (120, 84, 2.52), 0.038), ((0, 74), (180, 84, 1.60), (180, 74, 2.16), (176, 64, 2.62), 0.040), ((180, 82), (180, 66, 1.58), (180, 56, 2.10), (178, 44, 2.54), 0.040), ((180, 62), (180, 46, 1.52), (180, 34, 1.96), (178, 22, 2.34), 0.038), ((180, 42), (180, 26, 1.44), (180, 12, 1.78), (178, 0, 2.08), 0.034), ((180, 22), (180, 6, 1.36), (180, -10, 1.60), (180, -20, 1.82), 0.028)]
        for (a0, e0), p1, p2, p3, w in rows:
            bone = 'hairF' if e0 < 50 and a0 == 0 else 'hairT' if e0 > 60 else 'hairB'
            for off, k, ww in ((0, 1.0, 1.0), (9, 0.90, 0.72), (-9, 0.88, 0.72)): g = lambda p, q=1.0, off=off, k=k: (p[0] + off * q * (1 if p[0] < 90 else -1), p[1] - 3 * abs(off) / 9, 1 + (p[2] - 1) * k); L.append(([(a0 + off, e0, 1.02), g(p1), g(p2), g(p3, 1.6)], w * ww, 0.5, bone))
        self.locks(L, wide=0.40, sharp=1.35, k0=0.25, rows=self.r(6, 11))
    def cap_(self):
        """a very small hat, worn as if it were not"""
        sk, b = self.sk, self.b; o = hp(-46, 46, 1.02); n = unit((o - H.HC) + V(-0.02, 0.05, 0.01)); W = lambda P: solid(sk, P, 'head'); C = self.r(12, 20)
        p = self.ring(o, n, [(-0.006, 0.034), (-0.004, 0.0470), (0.010, 0.0490), (0.018, 0.0475), (0.050, 0.0560), (0.060, 0.0540), (0.064, 0.0420), (0.066, 0.0005)], C); b.grid('hat0', p, W(p.P), 'cap_', CLOTH, group=120); p = self.ring(o, n, [(0.008, 0.0480), (0.010, 0.0530), (0.018, 0.0530), (0.020, 0.0480)], C); b.grid('hat1', p, W(p.P), 'gold', GOLD, group=121)
        f = unit(V(-0.45, -0.25, 1) - n * float(np.dot(V(-0.45, -0.25, 1), n))); u = np.cross(n, f); k = rbox(o + f * 0.046 + n * 0.003, (0.036, 0.004, 0.026), np.stack([u, n, f], 1), 2.2, self.r(8, 12), 0.5, 'low'); b.grid('hat2', k, W(k.P), 'cap_', CLOTH, group=122, v=(0.02, 0.10))
    def collar_(self):
        """stands up to his ears; it has to, for the feathers"""
        g = self.b.grid
        def tall_(name, p, W, *a, **k): y = p.P[..., 1]; m = y.min(); p.P[..., 1] = m + (y - m) * 1.22; return g(name, p, W, *a, **k)
        self.b.grid = tall_; self.collar(); del self.b.grid
    def mantle(self):
        """three rows of somebody else's feathers"""
        sk, b = self.sk, self.b; g = 0
        for y0, n, l, r0 in ((1.215, self.r(12, 18), 0.175, 0.026), (1.258, self.r(11, 16), 0.160, 0.036), (1.300, self.r(9, 13), 0.135, 0.036)):
            for i in range(n):
                t = math.radians(42 + 276 * (i + 0.5) / n); side = abs(math.sin(t)); q = torso_r(t, min(y0, 1.306), r0); out = unit(V(math.sin(t) * (1.5 if side > 0.6 else 1.0), 0, math.cos(t))); base = V(q[0] * (1 + 0.50 * side ** 3), y0 + 0.030 * side ** 2, q[2]); L = l * (0.88 + 0.24 * ((i * 7) % 5) / 4)
                p = tube([base, base + out * 0.034 + V(0, -0.12 * L, 0), base + out * 0.066 + V(0, -0.52 * L, 0), base + out * (0.092 + 0.024 * (i % 2)) + V(0.010 * (1 if i % 2 else -1), -L, 0)], [0.012, 0.030, 0.031, 0.002], [0.004, 0.0085, 0.0060, 0.0015], C=self.r(4, 6), up=tuple(out + V(0, 0.4, 0)), R=self.r(4, 7), n=1.7); b.grid(f'mantle{g}', p, self.cloth_w(p.P), 'mantle', CLOTH, group=350 + g, u=(i % 6 / 6 + 0.004, (i % 6 + 1) / 6 - 0.004)); g += 1
    def cord(self):
        """gold rope in two falls from the shoulder: he was never an admiral's aide"""
        sk, b = self.sk, self.b
        for i, (d, r) in enumerate(((0.100, 0.0050), (0.150, 0.0045))): o, e = V(-0.150, 1.225, 0.070), V(-0.090, 1.180, 0.108); m = (o + e) / 2 + V(-0.030, -d, 0.026); p = tube([o, (o + m) / 2 + V(-0.018, -d * 0.12, 0.012), m, (e + m) / 2 + V(0.012, -d * 0.12, 0.010), e], r, C=self.r(4, 6), up=(0, 0, 1), R=self.r(8, 14)); b.grid(f'cord{i}', p, solid(sk, p.P, 'chest'), 'gold', GOLD, group=346 + i)


def corsair_more(cv, c):
    W, T, R = 0xF2E4D2, 0xDDA436, 0x8E2430; coat(cv, W, T, 0.060, R, (0.900, 0.810, 0.720, 0.630)); b = cv.on('coat')
    b.done(); b = cv.on('cuff'); b.lay(0xCDB6A2, 0.7 * ss(0.30, 0.0, b.v)); b.lay(T, np.maximum(band(b.v - 0.20, 0.035), band(b.v - 0.84, 0.045))); q = (b.u * 3) % 1; b.lay(T, band(np.hypot((q - 0.5) * 0.115, (b.v - 0.52) * 0.075) - 0.017, 0.0036)); b.done()
    b = cv.on('collar'); b.lay(T, band(b.v - 0.80, 0.045)); b.done()
    b = cv.on('mantle', chart=True); u = (b.u * 6) % 1; v = b.v; b.lay(0x5C5066, 0.85 * ss(0.36, 0.0, v)); b.lay(0xA89AAC, 0.75 * ss(0.55, 0.92, v)); b.lay(0x4A4056, 0.8 * band(u - 0.25, 0.035)); s_ = ((v * 16) + np.abs(u - 0.25) * 6) % 1; b.lay(0x5C5066, 0.55 * band(s_ - 0.5, 0.09)); b.lay(0xCBBECB, 0.6 * band(s_ - 0.15, 0.08) * ss(0.4, 0.8, v)); b.done()
    b = cv.on('hand', chart=True); b.fill(0x3A2C36); b.lay(0x241A24, 0.7 * ss(0.45, 0.36, cv.noise(b.u * 9, b.v * 12, 1))); b.lay(0x6A5464, 0.6 * ss(0.60, 0.68, cv.noise(b.u * 9 + 4, b.v * 14, 2))); b.done()
    b = cv.on('hat0', 'hat2'); b.lay(0x4A3A44, 0.7 * ss(0.58, 0.68, b.noise(30, 1))); u = np.abs(b.u - 0.5); b.done()
    b = cv.on('boottop', chart=True); b.fill(W); b.lay(0xCDB6A2, 0.6 * ss(0.45, 0.35, cv.noise(b.u * 12, b.v * 4, 1))); b.lay(T, np.maximum(band(b.v - 0.80, 0.035), band(b.v - 0.30, 0.02))); q = (b.u * 6) % 1; b.lay(T, band((b.v - 0.55) - np.abs(q - 0.5) * 0.5 + 0.10, 0.035) * (np.abs(q - 0.5) < 0.34)); b.done()


def corsair_face(b, c, cv):
    side = ss(0.034, 0.044, np.abs(b.x) + 0.35 * np.clip(b.y - 1.60, 0, 1)) * ss(1.574, 1.586, b.y + 0.35 * np.clip(-b.z, -0.10, 0.10) * -1); b.lay(0xE3C3AE, 0.90 * side)
    lines(b, c, [(0.022, 1.4940), (0.034, 1.4840), (0.0390, 1.4660)], [0.0006, 0.0016, 0.0005], 0.7); lines(b, c, [(0.058, 1.4960), (0.066, 1.4800), (0.060, 1.4640)], [0.0003, 0.0015, 0.0003], 0.6); lines(b, c, [(0.0050, 1.5480), (0.0085, 1.5600)], [0.0008, 0.0004], 0.7); lines(b, c, [(0.0, 1.5020), (0.0, 1.5180), (0.004, 1.5330)], [0.0004, 0.0014, 0.0004], 0.5)


wears('corsair', dict(skin='fair', hair=0xE6DCE0, ch=dict(shirt=0xF2E4D2, slv=0xF2E4D2, collar=0x9A2C38, lapel=0xF2E4D2, coat=0xF2E4D2, sleeve=0xF2E4D2, trousers=0x3E2A30, boot=0x43282A, boottop=0xF2E4D2, sole=0x8A6030, belt=0x342A34, sash=0x342A34, mantle=0x857A8E, cap_=0x2A2028, scalp=0xB9A0A6), silk_belt=True, shaved=0.42, low=0.40, mud=False, placket=False, own=dict(hroot=0xA898AC, hdark=0xC4B6C4, hlight=0xFAF2F0, htip=0xFFFAF4, hridge=0xFFFFFF), face=corsair_face, more=corsair_more, bare_charts=('mantle',)))


# ================================================================================================= the Maelstrom marine
class Marine(Fighter):
    """nobody has looked inside since the Maelstrom took the garrison; two lights look out"""
    PARTS = 'helm neck shirt_ gorget mail plates gauntlets hands gathered_ boots knees surcoat waist weed_'
    FIT_Y = tall(1.520, 1.180, 1.030, 0.560, 1.500); GIRTH = girth(1.12, 1.14, 1.30, 1.30, 0.86); HEAD, CHIN = (1.10, 1.0, 1.0), 1.524
    ARM = (0.176, 1.476, 0.272, 0.244, 1.32, 1.26); LEG = (0.100, 0.128, 1.18, 1.16)
    CHART = dict(helm=(420, 170), visor=(420, 110), plate=(300, 170), steel=(240, 60), void=(60, 40), weed=(60, 200), slv=(260, 150), fin=(200, 150), coat=(600, 230), boot=(260, 170), boottop=(220, 90), bracer=(260, 150))
    def helm(self):
        """a bucket with a brow, a slit with nothing behind it but the light"""
        self.loft('hat0', [(1.546, 1.470, 0.108, 0.112, 0.124), (1.542, 1.466, 0.124, 0.130, 0.140), (1.566, 1.492, 0.126, 0.133, 0.142), (1.569, 1.495, 0.118, 0.122, 0.134), (1.610, 1.590, 0.114, 0.117, 0.130), (1.660, 1.655, 0.092, 0.094, 0.104), (1.696, 1.696, 0.056, 0.058, 0.062), (1.710, 1.710, 0.0006, 0.0006, 0.0006)], 'helm', group=120)
        P = lambda th, i: 1 + 0.085 * np.exp(-(np.where(th > math.pi, TAU - th, th) / 0.50) ** 2) * (i > 0)
        self.loft('hat1', [(1.500, 1.520, 0.110, 0.108, 0.126), (1.504, 1.524, 0.126, 0.126, 0.142), (1.486, 1.508, 0.127, 0.130, 0.143), (1.440, 1.450, 0.118, 0.124, 0.136), (1.414, 1.424, 0.116, 0.122, 0.132), (1.396, 1.408, 0.128, 0.134, 0.144), (1.388, 1.400, 0.126, 0.132, 0.142), (1.396, 1.410, 0.100, 0.100, 0.112)], 'visor', group=121, ribs=P)
        self.loft('hat2', [(1.390, 1.390, 0.0005, 0.0005, 0.0005), (1.400, 1.400, 0.094, 0.090, 0.100), (1.480, 1.480, 0.102, 0.100, 0.114), (1.560, 1.560, 0.104, 0.104, 0.116), (1.580, 1.580, 0.0005, 0.0005, 0.0005)], 'void', group=122, C=self.r(10, 14)); self.lamps((0.036, 1.5225, 0.098), (0.0125, 0.0125, 0.0080))
        sk, b = self.sk, self.b; W = lambda P: solid(sk, P, 'head')
        for s in (1, -1): p = self.ring(V(s * 0.118, 1.522, -0.012), V(s, 0, 0), [(0.0, 0.036), (0.012, 0.036), (0.018, 0.031), (0.015, 0.024), (0.020, 0.018), (0.021, 0.0005)], self.r(9, 16)); b.grid(f'hat{3 + (s > 0)}', p, W(p.P), 'steel', CLOTH, group=123 + (s > 0))
        # the fin: a ray to every point
        n = self.r(7, 13); t = np.linspace(0, 1, n); a = np.radians(np.interp(t, [0, 1], [52, 196])); base = np.stack([np.zeros(n), 1.570 + 0.126 * np.sin(a), -0.010 + 0.118 * np.cos(a)], 1); tall_ = np.interp(t, [0, 0.12, 0.40, 0.75, 1], [0.004, 0.090, 0.165, 0.120, 0.020]) * np.where(np.arange(n) % 2 == 0, 1.0, 0.78); lean = np.radians(np.interp(t, [0, 1], [98, 205])); tip = base + np.stack([np.zeros(n), np.sin(lean), np.cos(lean)], 1) * tall_[:, None]
        G = np.array([[q + V(0.0055, 0, 0), q + (e - q) * 0.5 + V(0.0030, 0, 0), e, q + (e - q) * 0.5 - V(0.0030, 0, 0), q - V(0.0055, 0, 0)] for q, e in zip(base, tip)]); b.grid('hat5', Piece(G), W(G), 'fin', CLOTH, group=126, us=[0.02, 0.5, 0.98, 0.5, 0.02, 0.02])
        self.barnacles('hat', [(hp(a, e, 1.10), hp(a, e, 1.2) - H.HC) for a, e in ((38, 46), (52, 40), (46, 56), (-150, 42), (-138, 34))], W, 0.0115)
    def gorget(self): sk = self.sk; self.loft('gorget', [(1.296, 1.300, 0.060, 0.060, 0.060), (1.286, 1.292, 0.112, 0.092, 0.098), (1.300, 1.306, 0.112, 0.094, 0.100), (1.318, 1.324, 0.088, 0.080, 0.084), (1.352, 1.358, 0.080, 0.078, 0.080), (1.352, 1.358, 0.066, 0.064, 0.066)], 'steel', group=128, W=lambda P: solid(sk, P, 'chest'))
    def mail(self): self.long_sleeves(1.04, False, 0.270)
    def plates(self):
        self.pauldrons([(-0.066, 0.0006), (-0.058, 0.0420), (-0.034, 0.0660), (0.004, 0.0800), (0.046, 0.0860), (0.088, 0.0890), (0.096, 0.0950), (0.106, 0.0940), (0.104, 0.0820), (0.070, 0.0760)], sq=1.04); sk = self.sk
        for s, S in ((1, 'L'), (-1, 'R')): sh = sk.at('arm' + S); self.barnacles('bangle', [(sh + V(s * x, y, z), V(s * x, y + 0.02, z)) for x, y, z in ((0.052, 0.056, 0.036), (0.066, 0.040, 0.048), (0.070, 0.048, 0.016), (0.040, 0.062, 0.050))], self.cloth_w, 0.0125, 300 + 8 * (s > 0) + 8)
    def gauntlets(self): self.armband(0.262, 0.462, 0.0500, 'bracer'); sk = self.sk; [self.b.grid('band9' + S, p, solid(sk, p.P, 'twist' + S), 'steel', CLOTH, group=18 + (S == 'L')) for S in 'LR' for p in [self.ring(sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)), [(0.436, 0.030), (0.438, 0.0430), (0.448, 0.0460), (0.470, 0.0440), (0.480, 0.0350)], self.r(9, 16))]]
    def gathered_(self): self.gathered(0.440, 1.04)
    def knees(self):
        for s, S in ((1, 'L'), (-1, 'R')): p = self.ring(V(s * 0.0985, 0, -0.004), V(0, 1, 0), [(0.150, 0.0520), (0.152, 0.0660), (0.215, 0.0660), (0.290, 0.0715), (0.298, 0.0770), (0.330, 0.0800), (0.420, 0.0840), (0.456, 0.0880), (0.470, 0.0860), (0.468, 0.0700)], self.r(10, 18), 1.08); self.b.grid('hem' + S, p, solid(self.sk, p.P, 'shin' + S), 'boottop', CLOTH, group=48 + (s > 0)); g = self.ring(V(s * 0.100, 0.130, -0.004), V(0, 1, 0), [(-0.020, 0.050), (-0.018, 0.0640), (0.004, 0.0680), (0.022, 0.0620), (0.024, 0.050)], self.r(9, 16), 1.12); self.b.grid('sole9' + S, g, self.boot_w(g.P, S), 'steel', CLOTH, group=60 + (s > 0))
    def surcoat(self): self.tatters([(0.985, 0.124, 0.100, 0.098), (0.930, 0.138, 0.112, 0.110), (0.840, 0.156, 0.124, 0.128), (0.720, 0.176, 0.136, 0.146), (0.600, 0.194, 0.146, 0.162)], 0.150, 23, 0.06, wave_=0.045)
    def waist(self): self.strap_belt(((1.004, -0.002), (1.006, 0.0070), (0.996, 0.0130), (0.956, 0.0130), (0.944, 0.0080), (0.946, -0.002)), a=0.1310, f=0.1040, bk=0.1020); self.buckle(V(0, 0.971, 0.120), 1.3)
    def weed_(self): self.weeds([((0.100, 1.262, 0.080), 0.150, 0.02), ((-0.108, 1.262, 0.074), 0.110, -0.02), ((0.086, 1.262, -0.096), 0.17, 0.02)]); self.weeds([((0.104, 0.930, 0.100), 0.25, 0.03), ((0.124, 0.930, 0.074), 0.17, 0.02), ((-0.10, 0.930, -0.104), 0.24, -0.03)], 'hips', 3)


IRON = 0x958C9C


def marine_more(cv, c):
    N, E = 0x33406E, 0xE0CDB2; b = cv.on('shirt'); a, X, Y, k = body(b); D = dark(N, 1.1); F = (b.z > 0) * k
    # surcoat: an anchor on the breast, a pale band down each side
    b.lay(D, 1 - k); b.lay(E, 0.95 * k * band(np.abs(b.x) - 0.092, 0.0052) * (np.abs(b.z) > 0.02)); b.lay(D, 0.9 * k * (np.abs(b.x) > 0.100)); x, y = b.x, Y - 1.135; A = lambda q, m=1.0: b.lay(E, 0.96 * F * q * m)
    A(ss(0.0014, -0.0014, np.abs(np.hypot(x, y - 0.074) - 0.0130) - 0.0045)); A(ss(0.0010, -0.0010, np.maximum(np.abs(x) - 0.0062, np.abs(y - 0.006) - 0.058))); A(ss(0.0010, -0.0010, np.maximum(np.abs(x) - 0.030, np.abs(y - 0.040) - 0.0058)))
    r = np.hypot(x, y - 0.006); A(ss(0.0014, -0.0014, np.abs(r - 0.056) - 0.0072 * ss(1.25, 0.1, np.abs(np.arctan2(x, -(y - 0.006))))) * (y < -0.010)); [A(b.stroke(curve((s * 0.066, -0.004), (s * 0.052, -0.016), (s * 0.036, -0.016)), [0.0010, 0.0080, 0.0010], x, y, 0.3)) for s in (1, -1)]; b.done()
    b = cv.on('coat'); an = np.arctan2(b.x, b.z); y = b.y; out = b.u < 0.805; b.lay(D, 0.6 * out * ss(0.44, 0.36, cv.noise(an * 7, y * 3, 1))); b.lay(light(N), 0.5 * out * ss(0.60, 0.68, cv.noise(an * 9 + 3, y * 3, 2))); b.lay(0x7C84A6, 0.75 * out * ss(0.70, 0.56, y + 0.10 * (b.noise(20, 5) - 0.5))); b.lay(E, 0.95 * out * np.maximum(band(np.abs(an) - 0.42, 0.030), band(np.abs(an) - 2.62, 0.030))); b.lay(E, 0.95 * out * band(b.v - 0.965, 0.030)); b.lay(D, 0.9 * (~out)); b.lay(0x1C2038, 0.9 * out * ss(0.70, 0.76, b.noise(24, 6)) * (y < 0.74)); b.done()
    # mail: rings, half over the next
    b = cv.on('slv'); b.fill(0x6E6878); q, r = b.u * 24, b.v * 13; ro = np.floor(r); u = (q + 0.5 * (ro % 2)) % 1 - 0.5; d = np.hypot(u, (r - ro - 0.5) * 1.1); b.lay(0x3A3546, 0.95 * ss(0.20, 0.12, d)); b.lay(0xB4AABC, 0.9 * band(d - 0.34, 0.09)); b.lay(0x3A3546, 0.8 * ss(0.50, 0.58, d)); b.done()
    b = steel(cv, 'hat0', col=IRON); edged(b, IRON, 0.20, w=0.045); [b.lay(light(IRON, 2.0), 0.9 * (np.hypot(((b.u * 22) % 1 - 0.5) * 0.9, (b.v - 0.20) * 14) < 0.24))]; b.done(); b = steel(cv, 'hat1', col=IRON); edged(b, IRON, 0.20, 0.74, w=0.040); b.lay(light(IRON, 2.0), 0.9 * (np.hypot(((b.u * 22) % 1 - 0.5) * 0.9, (b.v - 0.74) * 11) < 0.24)); b.lay(dark(IRON, 1.2), 0.8 * band(b.x, 0.0014) * (b.z > 0)); b.done()
    b = steel(cv, 'bangle', col=IRON); edged(b, IRON, 0.72, w=0.045); b.done(); b = cv.on('steel', chart=True); b.lay(dark(IRON), 0.6 * ss(0.45, 0.36, cv.noise(b.u * 14, b.v * 4, 1))); b.lay(light(IRON, 1.4), 0.7 * band(b.v - 0.45, 0.12)); b.done()
    b = cv.on('boot', chart=True); b.fill(IRON); b.done(); b = steel(cv, 'boot', col=IRON); [b.lay(dark(IRON, 1.25), 0.9 * band(b.y + 0.25 * (b.z - 0.06) - y0, 0.0022) * (b.z > 0.02)) or b.lay(light(IRON, 1.6), 0.7 * band(b.y + 0.25 * (b.z - 0.06) - y0 + 0.006, 0.0030) * (b.z > 0.02)) for y0 in (0.062, 0.088)]; b.lay(dark(IRON), 0.7 * band(b.x - np.sign(b.x) * 0.1, 0.0016) * (b.y > 0.12) * (b.z > 0)); b.done()
    b = steel(cv, 'hem', col=IRON); edged(b, IRON, 0.10, 0.50, 0.90, w=0.04); b.done(); b = cv.on('band', 'bracer'); b.done(); b = steel(cv, 'band', col=IRON); edged(b, IRON, 0.14, 0.86, w=0.05); b.done()
    b = cv.on('hand', chart=True); b.fill(IRON); q = (b.v * 11) % 1; b.lay(dark(IRON, 1.2), 0.85 * band(q - 0.5, 0.10)); b.lay(light(IRON, 1.5), 0.6 * band(q - 0.72, 0.10)); b.done()
    b = cv.on('fin', chart=True); b.fill(0x3E5E78); v, u = b.v, b.u; b.lay(0x8FA07A, 0.8 * ss(0.35, 0.95, u)); q = (v * 6) % 1; b.lay(0x2A3550, 0.9 * np.minimum(1, band(np.abs(q - 0.5) - 0.5, 0.10))); b.lay(0xA8B48E, 0.5 * band(np.abs(q - 0.5) - 0.32, 0.06)); b.done()
    b = cv.on('weed', chart=True); b.lay(0x4E5E22, 0.8 * band(b.u - 0.25, 0.05)); b.lay(0xA8AE4A, 0.6 * ss(0.58, 0.68, cv.noise(b.u * 5, b.v * 12, 1))); b.lay(0x3A4A20, 0.6 * ss(0.44, 0.34, cv.noise(b.u * 5 + 2, b.v * 12, 2))); b.done()


wears('marine', dict(skin=0x2A2434, hair=0x2A2434, ch=dict(shirt=0x33406E, slv=0x6E6878, trousers=0x2C3458, coat=0x33406E, boot=IRON, boottop=IRON, sole=0x544C5C, belt=0x6E4630, helm=IRON, visor=IRON, plate=IRON, steel=IRON, bracer=IRON, fin=0x3E5E78, void=0x0E0C16, glass=0x4FF2F0, weed=0x72802C, shell=0xE8DCC4), placket=False, low=0.44, more=marine_more, bare_charts=('void', 'weed', 'fin', 'hand')))


# ================================================================================================= the drowned sentinel
CLOAK = [('scarfA1', 'chest', V(0, 1.190, -0.115), 'x'), ('scarfA2', 'scarfA1', V(0, 0.900, -0.135), 'x'), ('scarfA3', 'scarfA2', V(0, 0.600, -0.165), 'x')]


class Sentinel(Fighter):
    """the palace went down; nobody told him to stand easy"""
    PLUME = [V(0, 1.985, -0.040), V(0, 2.060, -0.120), V(0.010, 2.030, -0.250), V(0.020, 1.920, -0.360), V(0.015, 1.760, -0.440)]; RAW = ('pony',)
    PARTS = 'face_ shell_ plume neck shirt_ gorget epaulettes arms bracers hands tights greaves fins tassets loin waist badge cloak'
    FIT_Y = tall(1.720, 1.310, 1.160, 0.630, 1.640); GIRTH = girth(0.96, 0.90, 1.12, 1.16, 0.84); HEAD, CHIN = (1.02, 0.92, 1.0), 1.716; BARE_ARMS = SHOES = True
    ARM = (0.166, 1.622, 0.306, 0.276, 1.00, 1.10); LEG = (0.092, 0.118, 0.98, 1.14)
    EXTRA = [('pony1', 'head', PLUME[1], 'raw'), ('pony2', 'pony1', PLUME[2], 'raw'), ('pony3', 'pony2', PLUME[3], 'raw'), *CLOAK, ('ropeA1', 'hips', V(0, 0.930, 0.112), 'trunk'), ('ropeA2', 'ropeA1', V(0, 0.720, 0.128), 'trunk')]
    CHART = dict(helm=(420, 230), plate=(300, 150), steel=(240, 60), cloak=(420, 330), loin=(130, 230), pony=(260, 260), bracer=(260, 170), boot=(240, 230), fin=(200, 130), belt=(260, 60), tass=(140, 120), badge=(120, 90))
    def face_(self):
        self.head(); b = self.b
        for i, (n, _) in enumerate(b.parts):
            if n == 'head' or n.startswith('ear'): b.mark[i][:] = 0
        self.lamps((0.0365, 1.5230, 0.0985), (0.0200, 0.0078, 0.0080), tilt=16)
    def shell_(self):
        """a scallop for a helmet, its ribs run to a point between the eyes"""
        ribs = lambda th, i: 1 + (0.034 * np.abs(np.cos(th * 4.5)) + 0.05 * np.exp(-(np.where(th > math.pi, TAU - th, th) / 0.35) ** 2)) * (1 if 1 <= i <= 6 else 0) * (1 - 0.12 * i)
        self.loft('hat0', [(1.560, 1.440, 0.108, 0.112, 0.124), (1.548, 1.424, 0.142, 0.142, 0.152), (1.560, 1.440, 0.146, 0.146, 0.156), (1.590, 1.500, 0.128, 0.130, 0.142), (1.640, 1.590, 0.120, 0.122, 0.134), (1.690, 1.670, 0.094, 0.096, 0.106), (1.722, 1.716, 0.052, 0.054, 0.058), (1.734, 1.734, 0.0006, 0.0006, 0.0006)], 'helm', group=120, ribs=ribs, C=self.r(20, 40))
        self.strip('hat1', [hp(0, 40, 1.18), hp(0, 14, 1.24), hp(0, -4, 1.20), hp(0, -20, 1.10)], [0.012, 0.017, 0.011, 0.001], ['head'], 'steel', 121, th=0.008)
        for s in (1, -1): self.strip(f'hat{3 + s}', [hp(s * 74, 2, 1.10), hp(s * 66, -22, 1.16), hp(s * 52, -42, 1.26), hp(s * 34, -58, 1.46)], [0.026, 0.034, 0.024, 0.002], ['head'], 'steel', 123 + s, up=(s * 0.9, 0, 0.5), th=0.007)
    def plume(self):
        """it still streams, though there is no wind down there"""
        sk, b = self.sk, self.b
        for n, (off, w, tw, l) in enumerate(((V(0, 0, 0), 1.0, 0.5, 1.0), (V(0.026, 0.014, 0.0), 0.72, 1.4, 0.9), (V(-0.026, 0.010, 0.0), 0.72, -1.3, 1.05), (V(0.012, -0.030, 0.012), 0.60, 1.8, 0.82), (V(-0.014, 0.038, -0.006), 0.56, -1.0, 0.95))[:self.r(4, 5)]):
            path = [p + off * k for p, k in zip(self.PLUME, (0.2, 0.8, 1.4, 2.1, 3.4))]; path[-1] = path[-2] + (path[-1] - path[-2]) * l; p = tube(path, np.array([0.016, 0.040, 0.050, 0.038, 0.002]) * w, np.array([0.016, 0.028, 0.030, 0.020, 0.002]) * w, C=self.r(6, 9), up=(1, 0, 0.2), n=1.8, R=self.r(9, 16), twist=tw); b.grid(f'pony{n}', p, chain(sk, p.P, ['head', 'pony1', 'pony2', 'pony3'], 0.03), 'pony', HAIR, group=95 + n, u=(0.2 * n, 0.2 * n + 0.19))
    def gorget(self): sk = self.sk; self.loft('gorget', [(1.292, 1.300, 0.060, 0.060, 0.060), (1.262, 1.290, 0.108, 0.094, 0.096), (1.284, 1.304, 0.106, 0.094, 0.098), (1.312, 1.322, 0.078, 0.072, 0.078), (1.350, 1.384, 0.076, 0.070, 0.086), (1.350, 1.384, 0.064, 0.058, 0.074)], 'steel', group=128, W=lambda P: solid(sk, P, 'chest'))
    def epaulettes(self): self.pauldrons([(-0.070, 0.0006), (-0.062, 0.0400), (-0.040, 0.0640), (-0.006, 0.0820), (0.034, 0.0920), (0.070, 0.0980), (0.086, 0.1000), (0.088, 0.0930), (0.050, 0.0800)], ribs=9)
    def arms(self): self.bare_arms()
    def bracers(self): sk = self.sk; [self.b.grid('band' + S, p, chain(sk, p.P, ['fore' + S, 'twist' + S], 0.05), 'bracer', CLOTH, group=16 + (S == 'L')) for S in 'LR' for p in [self.ring(sk.at('arm' + S), unit(sk.at('fore' + S) - sk.at('arm' + S)), [(0.236, 0.036), (0.230, 0.0560), (0.246, 0.0600), (0.290, 0.0520), (0.360, 0.0440), (0.430, 0.0390), (0.446, 0.0440), (0.456, 0.0430), (0.456, 0.030)], self.r(10, 18), 1.10)]]
    def greaves(self):
        """plate from the knee down, a point at the kneecap"""
        for s, S in ((1, 'L'), (-1, 'R')):
            p = self.ring(V(s * 0.0985, 0, -0.010), V(0, 1, 0), [(0.096, 0.046), (0.094, 0.0560), (0.120, 0.0560), (0.180, 0.0520), (0.260, 0.0590), (0.350, 0.0680), (0.420, 0.0700), (0.440, 0.0760), (0.448, 0.0740), (0.444, 0.060)], self.r(10, 18), 1.06); f = np.clip(p.P[..., 2] / 0.06, 0, 1) ** 2; p.P[..., 1] += 0.055 * f * ss(0.38, 0.44, p.P[..., 1]); p.P[..., 2] += 0.010 * f * ss(0.36, 0.44, p.P[..., 1]); self.b.grid('hem' + S, p, solid(self.sk, p.P, 'shin' + S), 'boot', CLOTH, group=48 + (s > 0))
    def tights(self): self.trousers([(0.765, 0.0770, 0.088, 0.094), (0.690, 0.0720, 0.080, 0.084), (0.600, 0.0660, 0.074, 0.074), (0.500, 0.0610, 0.070, 0.070), (0.430, 0.0580, 0.066, 0.066), (0.330, 0.0500, 0.056, 0.058), (0.200, 0.0440, 0.048, 0.050)])
    def fins(self):
        """what a sea people make of a boot"""
        n = 7
        for s, S in ((1, 'L'), (-1, 'R')):
            t = np.linspace(-1, 1, n); R = [(-0.050, 0.030, 0.058, 0), (0.000, 0.046, 0.078, 0), (0.060, 0.056, 0.058, 0), (0.120, 0.082, 0.036, 0), (0.190, 0.116, 0.020, 1)]; G = []
            for z, w, h, tip in R: row = [V(s * 0.100 + w * x * (1.0), h * (1 - 0.55 * abs(x) ** 2.5) * (1 if i % 2 == 0 or not tip else 0.8), z - (0.050 * (i % 2) if tip else 0) - 0.020 * tip * x * x) for i, x in enumerate(t)]; G.append(row + [V(q[0], 0.003, q[2]) for q in row[::-1]])
            G = np.array(G); first = np.broadcast_to(G[0].mean(0), G[:1].shape); G = np.concatenate([first, G]); self.b.grid('sole' + S, Piece(G), self.boot_w(G, S), 'fin', CLOTH, group=44 if s > 0 else 45)
    def tassets(self):
        """leaves of plate over the hips"""
        for i, a in enumerate((52, 86, 122, -52, -86, -122)): t = math.radians(a); at = lambda y, g, dt=0.0: V((0.132 + g) * math.sin(t + dt), y, (0.104 + g) * math.cos(t + dt)); p = tube([at(0.955, 0.004), at(0.900, 0.018), at(0.820, 0.030), at(0.750, 0.036)], [0.044, 0.052, 0.046, 0.003], 0.0055, C=self.r(5, 6), up=(math.sin(t), 0.1, math.cos(t)), R=self.r(5, 8), n=1.8); self.b.grid(f'tass{i}', p, self.skirt_w(p.P), 'tass', CLOTH, group=360 + i)
    def loin(self): self.strip('loin0', [(0, 0.965, 0.110), (0, 0.880, 0.124), (0, 0.740, 0.138), (0.006, 0.600, 0.142), (0.010, 0.500, 0.140)], [0.052, 0.062, 0.068, 0.056, 0.004], ['hips', 'ropeA1', 'ropeA2'], 'loin', 366, up=(0, 0, 1), th=0.005); self.strip('loin1', [(0.044, 0.960, 0.104), (0.060, 0.860, 0.116), (0.074, 0.740, 0.124), (0.082, 0.640, 0.122)], [0.020, 0.028, 0.030, 0.003], ['hips', 'ropeA1', 'ropeA2'], 'loin', 367, up=(0.3, 0, 1), th=0.004)
    def waist(self): self.strap_belt(((1.016, -0.002), (1.018, 0.0080), (1.004, 0.0150), (0.972, 0.0120), (0.950, 0.0150), (0.936, 0.0080), (0.938, -0.002)), a=0.1290, f=0.1020, bk=0.1000)
    def badge(self):
        """a scallop at the belt, and its twin that holds the cloak"""
        for j, (o, f, q, bone) in enumerate(((V(0, 0.945, 0.128), 1, 1.0, 'hips'), (V(0, 1.215, -0.128), -1, 1.15, 'chest'))):
            n = self.r(9, 17); t = np.linspace(-1.9, 1.9, n); rim = np.array([V(f * math.sin(a) * 0.044, math.cos(a) * 0.044 + 0.006, 0) * (1 + 0.07 * math.cos(a * 9)) * q for a in t]); G = np.array([[o + V(0, -0.030 * q, 0)] * n, [o + r * 0.6 + V(0, 0, f * 0.012 * q) for r in rim], [o + r + V(0, 0, f * 0.004) for r in rim], [o + r + V(0, 0, -f * 0.006) for r in rim]]); p = Piece(G, closed=False); c = np.cross(G[1, 1 + n // 2] - G[1, n // 2], G[2, n // 2] - G[1, n // 2]); p.flip = bool(c[2] * f < 0); self.b.grid(f'badge{j}', p, solid(self.sk, G, bone), 'badge', CLOTH, group=368 + j)
    def cloak(self):
        """from shoulder to calf, and torn from there on"""
        n = self.r(11, 21); x = np.linspace(-1, 1, n); j = ragged(n, 9) * 0.20; rows = [(1.270, 0.128, -0.104), (1.180, 0.142, -0.124), (1.060, 0.158, -0.134), (0.900, 0.184, -0.150), (0.740, 0.214, -0.172), (0.560, 0.246, -0.200), (0.440, 0.266, -0.220)]; G = []
        for i, (y, w, z) in enumerate(rows): f = np.interp(y, [0.44, 1.2], [1, 0.1]); G.append(np.stack([x * w, np.full(n, y) - (j if i == len(rows) - 1 else 0) - 0.02 * x * x * (i == 0), z + 0.050 * x * x + 0.012 * f * np.cos(x * 9 + 0.6)], 1))
        G = np.array(G); back = G[::-1] + V(0, 0, 0.006); P = np.concatenate([G, back]); p = Piece(P, closed=False); m = n // 2; q = np.cross(G[1, m + 1] - G[1, m], G[2, m] - G[1, m]); p.flip = bool(q[2] > 0); W = chain(self.sk, P, ['chest', 'scarfA1', 'scarfA2', 'scarfA3'], [0.03, 0.07, 0.07]); self.b.grid('cloak', p, W, 'cloak', CLOTH, group=370, vs=np.concatenate([np.linspace(0, 0.78, len(rows)), np.linspace(0.80, 1, len(rows))]))


BRONZE, EDGE, TEAL = 0x7E7648, 0xC08A36, 0x2E7C74


def bronze(cv, *parts, edges=(), veins=0.0, col=BRONZE):
    """bronze gone green in the hollows, its edges rubbed gold, light running in the engraving"""
    b = cv.on(*parts); b.lay(0x5E7A62, 0.60 * ss(0.50, 0.38, b.noise(14, 2))); b.lay(dark(col), 0.55 * ss(0.44, 0.34, b.noise(20, 3))); b.lay(0x9A5E34, 0.45 * ss(0.62, 0.70, b.noise(24, 4))); b.lay(light(col, 1.2), 0.5 * ss(0.35, 0.95, b.n[:, 1]))
    for v0 in edges: b.lay(EDGE, 0.95 * band(b.v - v0, 0.045)); b.lay(0xF0C870, 0.8 * band(b.v - v0 + 0.02, 0.014)); b.lay(dark(col, 1.3), 0.8 * band(b.v - v0 - 0.062, 0.014))
    return b


def cloth_folds(cv, name, col, n=9, seed=3):
    b = cv.on(name, chart=True); u, v = b.u, b.v; w = cv.noise(u * n + v * 0.6, v * 1.6 + 3, seed); b.lay(dark(col), 0.75 * ss(0.46, 0.38, w)); b.lay(light(col, 0.9), 0.55 * ss(0.58, 0.66, w)); return b


def sentinel_more(cv, c):
    P = 0x2A1C30; cv.on('head', 'neck', 'ear').fill(P).done(); b = cv.on('head'); b.lay(0x4A3452, 0.6 * ss(0.3, 0.9, b.n[:, 2]) * ss(1.50, 1.45, b.y)); b.done()
    b = cv.on('shirt'); a, X, Y, k = body(b); k2 = k * (b.u < 0.638); b.lay(0x5A5230, 1 - k2); b.lay(BRONZE, k2); scales(b, X, Y, k2, 0.034, 0.034, dark(BRONZE, 1.25), light(BRONZE, 1.2), 0xC08A36); b.lay(0x5E7A62, 0.35 * k2 * ss(0.50, 0.38, b.noise(12, 2))); b.done()
    b = bronze(cv, 'hat0', edges=(0.22,)); th = np.arctan2(b.x, b.z + 0.010); q = np.abs(np.cos(th * 4.5)); r = b.v > 0.28; b.lay(dark(BRONZE, 1.3), 0.85 * r * ss(0.30, 0.08, q)); b.lay(0xF2CE78, 0.85 * r * ss(0.965, 0.992, q)); b.done(); b = cv.on('steel', chart=True); b.fill(BRONZE); b.lay(EDGE, 0.95 * np.maximum(band(b.u - 0.05, 0.10), band(b.u - 0.55, 0.10))); b.lay(0x5E7A62, 0.5 * ss(0.5, 0.38, cv.noise(b.u * 6, b.v * 5, 1))); b.lay(0xF2CE78, 0.7 * band(b.v - 0.45, 0.05)); b.done()
    b = cv.on('bangle'); b.fill(0xD3B48C); u = (b.u * 9) % 1; b.lay(0x8A6A54, 0.85 * ss(0.20, 0.05, np.abs(u - 0.5)) * ss(0.05, 0.35, b.v)); b.lay(0xF2DDB8, 0.75 * ss(0.36, 0.48, np.abs(u - 0.5)) * ss(0.1, 0.5, b.v)); b.lay(0x9A7A5E, 0.6 * band(((b.v + 0.03 * np.cos(u * 6.28)) * 7) % 1 - 0.5, 0.10)); b.lay(0x7A5A48, 0.7 * ss(0.86, 0.96, b.v)); b.done()
    b = bronze(cv, 'band', edges=(0.16, 0.86)); w = cv.noise(b.u * 5, b.v * 3, 5); b.lay(0xFFD27A, 0.9 * band(w - 0.5, 0.012) * (b.v > 0.28) * (b.v < 0.78)); b.done(); b = bronze(cv, 'hem', edges=(0.10, 0.88)); w = cv.noise(np.abs(b.x) * 30, b.y * 9, 5); b.lay(0xFFD27A, 0.9 * band(w - 0.5, 0.012) * (b.z > 0)); b.lay(EDGE, 0.8 * band(np.abs(b.x) - 0.0985, 0.003) * (b.z > 0) * (b.y > 0.14)); b.done()
    b = cv.on('fin', chart=True); b.fill(BRONZE); q = np.abs(((b.u * 14) % 2) - 1); b.lay(EDGE, 0.9 * ss(0.72, 0.92, q) * (b.u < 0.48) * (b.v > 0.3)); b.lay(dark(BRONZE, 1.2), 0.7 * ss(0.3, 0.1, q) * (b.u < 0.48) * (b.v > 0.5)); b.lay(0x5E7A62, 0.5 * ss(0.5, 0.38, cv.noise(b.u * 8, b.v * 5, 1))); b.done()
    b = cv.on('tass', chart=True); b.fill(BRONZE); b.lay(EDGE, 0.9 * np.maximum(band(b.u - 0.04, 0.06), band(b.u - 0.50, 0.06))); b.lay(EDGE, 0.8 * ss(0.86, 0.95, b.v)); b.lay(dark(BRONZE), 0.6 * band((b.v * 5) % 1 - 0.5, 0.08)); b.lay(0x5E7A62, 0.5 * ss(0.5, 0.38, cv.noise(b.u * 6, b.v * 5, 1))); b.done()
    b = cv.on('badge', chart=True); b.fill(0xD9A24A); q = np.abs(np.cos((b.u - 0.5) * 3.8 * 4.5)); b.lay(0x8A5A24, 0.85 * ss(0.4, 0.1, q)); b.lay(0xFFE0A0, 0.7 * ss(0.9, 0.99, q)); b.done(); b = cv.on('belt'); b.fill(BRONZE); [b.lay(EDGE, band(b.v - v0, 0.06)) for v0 in (0.24, 0.78)]; b.done()
    for nm in ('cloak', 'loin'): b = cloth_folds(cv, nm, TEAL, 11 if nm == 'cloak' else 4); b.lay(0x1E4A54, 0.65 * ss(0.50, 0.80, b.v) if nm == 'cloak' else 0.55 * ss(0.4, 1.0, b.v)); b.lay(0xC9B25E, 0.8 * band(cv.noise(b.u * 7, b.v * 5, 8) - 0.5, 0.008) * ss(0.45, 0.7, b.v) * (b.v < 0.79)); b.done()
    b = cv.on('trousers'); b.fill(0x5E6450); b.lay(0x3E4840, 0.6 * ss(0.45, 0.36, b.noise(16, 2))); b.lay(0x8A8E70, 0.45 * ss(0.60, 0.68, b.noise(20, 1))); b.done(); b = cv.on('hand', chart=True); b.fill(0x55604E); b.lay(0x3A4438, 0.6 * ss(0.45, 0.36, cv.noise(b.u * 9, b.v * 12, 1))); b.lay(0x8A9070, 0.5 * ss(0.60, 0.68, cv.noise(b.u * 9 + 4, b.v * 14, 2))); b.done()


wears('sentinel', dict(skin=0x5F9598, hair=0x2C8278, ch=dict(shirt=BRONZE, trousers=0x5E6450, boot=BRONZE, belt=BRONZE, helm=BRONZE, plate=0xD3B48C, steel=BRONZE, bracer=BRONZE, fin=BRONZE, tass=BRONZE, badge=0xD9A24A, cloak=TEAL, loin=TEAL, glass=0xFFE6A0, pony=0x2C8278), bare=True, placket=False, low=0.45, mud=False, plait=3, own=dict(hroot=0x174C52, hdark=0x236A68, hlight=0x4FAE98, htip=0x56B4A0, hridge=0x8AD6BC), more=sentinel_more, bare_charts=('cloak', 'loin', 'fin', 'badge')))


# ================================================================================================= the coral golem
class Golem(Fighter):
    """a reef that got up. Boulders on the common bones, all placed as worn; what holds them together shows in the gaps"""
    PARTS = 'core stones brow fists reef_'
    FIT_Y = tall(1.700, 1.100, 0.950, 0.500, 1.650); GIRTH = girth(2, 2, 2, 2); HEAD, CHIN = (1.1, 1.0, 1.0), 1.720
    ARM = (0.400, 1.660, 0.400, 0.420, 3.0, 2.4); LEG = (0.200, 0.262, 2.4, 1.9); RAW = ('core', 'stone', 'coral', 'sponge', 'shellfish', 'lamp')
    CHART = dict(rock=(1180, 860), core=(60, 60), coral=(260, 200), sponge=(150, 100), shell=(60, 60), glass=(50, 40))
    def __init__(self, *a, **k): self.k = 0; super().__init__(*a, **k)

    def stone(self, c, h, bone, R=None, n=2.7, tint=0):
        """one boulder, a little out of true; each has its own square of the atlas"""
        b = self.b; W = lambda P: solid(self.sk, P, bone) if isinstance(bone, str) else sum(solid(self.sk, P, q) * w for q, w in bone); p = rbox(V(*c), h, R, n, self.r(8, 12), 0.62, None if self.hi else 'low'); i = self.k; self.k += 1
        d = p.P - np.asarray(c); q = unit(d + 1e-9) if False else d / (np.linalg.norm(d, axis=-1, keepdims=True) + 1e-9); f = 1 + 0.050 * np.sin(q[..., 0:1] * 5 + i * 1.7) * np.sin(q[..., 1:2] * 4 + i * 2.3) + 0.040 * np.sin(q[..., 2:3] * 6 + i); p.P[:] = np.asarray(c) + d * f
        gx, gy = i % 8, i // 8; b.grid(f'stone{i}', p, W(p.P), 'rock', CLOTH, group=400 + i, u=(gx / 8 + 0.003, (gx + 1) / 8 - 0.003), v=(gy / 9 + 0.003, (gy + 1) / 9 - 0.003))

    def pair(self, c, h, bone, R=None, **k):
        for s, S in ((1, 'L'), (-1, 'R')): bn = bone + S if isinstance(bone, str) and bone[-1] == '*' else bone; bn = bone.replace('*', S) if isinstance(bone, str) else [(q.replace('*', S), w) for q, w in bone]; self.stone(V(c[0] * s, c[1], c[2]), h, bn, None if R is None else R(s), **k)

    def worn(self): return self.skeleton(False)
    def core(self):
        """the light in it: seen wherever two stones do not quite meet"""
        w, sk, b = self.worn(), self.sk, self.b; g = 0
        def run(P, r, bone):
            nonlocal g; p = tube([V(*q) for q in P], r, r, C=self.r(6, 9), up=(0, 0, 1)); b.grid(f'core{g}', p, solid(sk, p.P, bone), 'core', LIT, group=460 + g, ink=0.0); g += 1
        run([(0, 0.92, 0), (0, 1.02, 0), (0, 1.12, 0)], [0.120, 0.185, 0.180], 'hips'); run([(0, 1.06, 0), (0, 1.18, 0), (0, 1.30, 0)], [0.180, 0.192, 0.200], 'spine'); run([(0, 1.26, 0), (0, 1.42, 0), (0, 1.60, 0), (0, 1.74, 0)], [0.200, 0.245, 0.240, 0.080], 'chest')
        for S in 'LR':
            A = [w.at(n + S) for n in ('arm', 'fore', 'hand')]; run([A[0], (A[0] + A[1]) / 2, A[1]], 0.072, 'arm' + S); run([A[1], (A[1] + A[2]) / 2, A[2]], 0.080, 'fore' + S); B = [w.at(n + S) for n in ('leg', 'shin', 'foot')]; run([B[0], (B[0] + B[1]) / 2, B[1]], 0.095, 'leg' + S); run([B[1], (B[1] + B[2]) / 2, B[2]], 0.095, 'shin' + S)

    def stones(self):
        w = self.worn(); e, h = w.at('foreL'), w.at('handL'); a = w.at('armL'); d = unit(h - e); T = lambda s: rz(s * 42); P = self.pair; at = lambda p, k, z=0.0: V(*(p + d * k + V(0, 0, z)))
        P((0.176, 1.500, 0.120), (0.178, 0.185, 0.165), 'chest', lambda s: rz(-s * 10)); P((0.178, 1.520, -0.150), (0.176, 0.230, 0.130), 'chest', lambda s: rz(s * 12)); self.stone((0, 1.690, -0.090), (0.200, 0.110, 0.130), 'chest')
        P((0.112, 1.258, 0.106), (0.108, 0.078, 0.110), 'spine'); P((0.104, 1.102, 0.094), (0.099, 0.072, 0.105), [('spine', 0.5), ('hips', 0.5)]); P((0.235, 1.215, 0.010), (0.100, 0.130, 0.130), 'spine', lambda s: rz(-s * 14)); self.stone((0, 1.160, -0.125), (0.215, 0.165, 0.095), 'spine')
        self.stone((0, 0.965, 0.060), (0.130, 0.110, 0.130), 'hips', rx(8)); P((0.150, 0.985, -0.060), (0.130, 0.115, 0.125), 'hips')
        P(at(a, -0.010, -0.005) + V(0.025, 0.050, 0), (0.250, 0.195, 0.235), [('arm*', 0.62), ('clav*', 0.38)], lambda s: rz(s * 24)); P(at(a, 0.205), (0.108, 0.150, 0.118), 'arm*', T); P(at(a, 0.330, -0.085), (0.080, 0.090, 0.070), 'arm*', T)
        P(at(e, 0.170, 0.010), (0.158, 0.195, 0.168), 'fore*', T); P(at(e, 0.075, 0.085), (0.100, 0.100, 0.090), 'fore*', T); P(at(e, 0.345), (0.132, 0.072, 0.140), 'fore*', T)
        P((0.215, 0.740, 0.010), (0.158, 0.215, 0.168), 'leg*', lambda s: rz(s * 6)); P((0.300, 0.800, 0.020), (0.092, 0.150, 0.120), 'leg*', lambda s: rz(s * 10)); P((0.238, 0.500, 0.085), (0.112, 0.092, 0.092), 'shin*'); P((0.250, 0.320, 0.005), (0.160, 0.175, 0.165), 'shin*'); P((0.325, 0.400, -0.020), (0.090, 0.110, 0.110), 'shin*'); P((0.262, 0.100, 0.010), (0.185, 0.105, 0.185), 'foot*', None, n=3.0)
        for i, x in enumerate((-0.115, 0.0, 0.115)): P((0.262 + x, 0.070, 0.200 - 0.025 * abs(i - 1)), (0.068, 0.070, 0.085), [('foot*', 0.45), ('toe*', 0.55)])

    def brow(self):
        """a face like a shut door, under a stone like a cap"""
        self.stone((0, 1.840, 0.055), (0.132, 0.105, 0.120), 'head', n=2.4); [self.stone((x, 1.945 - 0.10 * abs(x), 0.060 - 0.5 * abs(x) ** 1.5), (0.082, 0.072, 0.150), 'head', rz(-x * 160)) for x in (-0.110, 0.0, 0.110)]; self.stone((0, 1.930, -0.085), (0.165, 0.085, 0.110), 'head')
        for i, s in enumerate((1, -1)): k = rbox(V(s * 0.058, 1.858, 0.166), (0.0270, 0.0250, 0.0180), None, 2.0, self.r(8, 12), 0.8, 'low'); self.b.grid(f'lamp{i}', k, solid(self.sk, k.P, 'head'), 'glass', LIT, group=290 + i, ink=0.0)

    def fists(self):
        w = self.worn()
        for s, S in ((1, 'L'), (-1, 'R')):
            wr = w.at('hand' + S); d = unit(wr - w.at('fore' + S)); inw = V(-s * math.cos(w.arm_out), -math.sin(w.arm_out), 0); R = rz(s * 42); at = lambda k, z, i=0.0: wr + d * k + V(0, 0, z) + inw * i
            self.stone(at(0.085, 0.0, -0.004), (0.098, 0.100, 0.140), 'hand' + S, R, n=3.0)
            for j, (z, bn) in enumerate(((0.100, 'index'), (0.032, 'fingers'), (-0.036, 'fingers'), (-0.102, 'fingers'))): self.stone(at(0.205 - 0.012 * abs(j - 1.4), z, 0.004), (0.058, 0.062, 0.036), bn + 'A' + S, R, n=3.0); self.stone(at(0.296 - 0.016 * abs(j - 1.4), z, 0.010), (0.050, 0.048, 0.033), bn + 'B' + S, R, n=3.0) if self.hi else None
            self.stone(at(0.075, 0.150, 0.060), (0.046, 0.078, 0.046), 'thumbA' + S, R @ rx(-24), n=2.8)

    def reef_(self):
        """what grows on it"""
        sk, b = self.sk, self.b; g = 0; r = np.random.default_rng(12)
        def branch(p, d, l, w, depth, W):
            nonlocal g; d = unit(d); q = p + d * l; m = p + d * l * 0.5 + V(*r.uniform(-0.014, 0.014, 3)); t = tube([p, m, q, q + d * w * 0.9], [w * 1.15, w, w * 0.86, w * 0.25], C=self.r(5, 7), up=(0.1, 0.2, 1), R=self.r(4, 6)); b.grid(f'coral{g}', t, W(t.P), 'coral', CLOTH, group=480 + g); g += 1
            if depth: [branch(q - d * l * k, d + V(*(np.array(e) + r.uniform(-0.2, 0.2, 3))), l * 0.70, w * 0.74, depth - 1, W) for e, k in (((0.8, 0.2, 0.2), 0.10), ((-0.7, 0.35, -0.2), 0.32))]
        for s, S in ((1, 'L'), (-1, 'R')):
            W = lambda P, S=S: solid(sk, P, 'arm' + S) * 0.62 + solid(sk, P, 'clav' + S) * 0.38; o = V(s * 0.330, 1.850, -0.060); branch(o, V(s * 0.10, 1, -0.05), 0.170, 0.034, self.r(1, 2), W); branch(o + V(s * 0.03, -0.01, 0), V(s * 0.95, 0.7, 0.05), 0.130, 0.027, 1, W)
            for i, (x, y, z, k) in enumerate(((0.500, 1.835, 0.060, 1.0), (0.560, 1.795, 0.030, 0.8), (0.450, 1.850, 0.110, 0.75), (0.530, 1.800, 0.110, 0.85))): q = self.ring(V(s * x, y, z), unit(V(s * 0.35, 1, 0.15 + 0.1 * i)), [(-0.03, 0.030 * k), (0.030 * k, 0.034 * k), (0.066 * k, 0.040 * k), (0.072 * k, 0.034 * k), (0.066 * k, 0.024 * k), (0.030 * k, 0.018 * k), (0.028 * k, 0.0005)], self.r(7, 10)); b.grid(f'sponge{i}{S}', q, W(q.P), 'sponge', CLOTH, group=520 + i + 4 * (s > 0))
            self.barnacles('shellfish' + S, [(V(s * x, y, z), V(s * 0.25, 0.15, 1)) for x, y, z in ((0.500, 1.700, 0.205), (0.540, 1.725, 0.185), (0.530, 1.675, 0.195), (0.470, 1.730, 0.210))], W, 0.023, 530 + 8 * (s > 0)); L = lambda P, S=S: solid(sk, P, 'shin' + S)
            for i, (x, y, z) in enumerate(((0.375, 0.420, 0.070), (0.390, 0.370, 0.050), (0.360, 0.350, 0.100))): q = self.ring(V(s * x, y, z), unit(V(s * 1, 0.5, 0.6)), [(-0.02, 0.020), (0.016, 0.023), (0.036, 0.025), (0.036, 0.016), (0.012, 0.0005)], self.r(6, 9)); b.grid(f'sponge{8 + i}{S}', q, L(q.P), 'sponge', CLOTH, group=546 + i + 4 * (s > 0))


def golem_paint(cv, s):
    from cast_paint import fill
    fill(cv, dict(rock=0xD0606A, core=0x2FD8B4, coral=0xE85A2C, sponge=0xF0B42A, shell=0xEFE0C6, glass=0x5CF6D8)); b = cv.on('rock', chart=True); n = b.n; i = np.floor(b.u * 8) + 8 * np.floor(b.v * 9)
    # planes knocked off it: a stone is as many flats as the ways it can face
    r = np.random.default_rng(5); D = r.normal(size=(26, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); q = n @ D.T; o = np.argsort(-q, 1); e = np.take_along_axis(q, o[:, :1], 1)[:, 0] - np.take_along_axis(q, o[:, 1:2], 1)[:, 0]; h = np.sin(o[:, 0] * 12.9898 + i * 78.233) * 43758.5453; h = h - np.floor(h); g = np.sin(i * 41.3) * 9973.1; g = g - np.floor(g)
    b.lay(0xC23E3A, 0.75 * (g > 0.72)); b.lay(0xE58A8A, 0.55 * (g < 0.34)); b.lay(0xA83C50, 0.30 * ss(0.55, 0.95, h) * ss(0.0, 0.05, e)); b.lay(0xF2A49C, 0.30 * ss(0.45, 0.05, h) * ss(0.0, 0.05, e)); b.lay(0x8E2C44, 0.40 * ss(0.030, 0.004, e)); b.lay(0x7E2844, 0.45 * ss(-0.35, -0.9, n[:, 1])); b.lay(0xF6B2A6, 0.40 * ss(0.45, 0.95, n[:, 1])); p = b.noise(26, 2); b.lay(0x9A3448, 0.40 * ss(0.68, 0.74, p)); b.done()
    b = cv.on('coral', chart=True); b.lay(0xB8361C, 0.7 * ss(0.44, 0.34, b.noise(26, 1))); b.lay(0xFF9A5A, 0.7 * ss(0.45, 1.0, b.v)); b.lay(0xFFC08A, 0.6 * ss(0.70, 0.76, b.noise(70, 2))); b.done()
    b = cv.on('sponge', chart=True); b.lay(0xB87414, 0.8 * ss(0.68, 0.80, b.v)); b.lay(0xFFE07A, 0.8 * band(b.v - 0.58, 0.07)); b.lay(0xC8861A, 0.6 * ss(0.66, 0.73, cv.noise(b.u * 12, b.v * 9, 1))); b.done(); b = cv.on('shell', chart=True); b.lay(0x8A6E60, 0.9 * ss(0.62, 0.80, b.v)); b.lay(0xBCA48E, 0.6 * (np.abs((b.u * 7) % 1 - 0.5) < 0.14)); b.done()


def _register():
    from cast_paint import BARE, PAINT
    PAINT['golem'] = lambda cv: golem_paint(cv, None); BARE['golem'] = ('core', 'glass')


_register()
CAST.update(gunner=Gunner, corsair=Corsair, marine=Marine, sentinel=Sentinel, golem=Golem)
del ry, shaven, mix, dirt
