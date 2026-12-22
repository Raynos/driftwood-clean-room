"""sailors.py: the other sailors of the archipelago (V3, lane hero): marlo, kaia, wim, sunny, nell, bram, pem and dax.

No picture was painted for these eight: they are their page in src/game/life/people.ts (colours, hair, hat, build), cut from
the wardrobe (wardrobe.py) like the villagers. Their heights are here; `scale` there is for the old bodies.
"""
import numpy as np

from cast import CAST
from deepfolk import Deep
from folk_paint import aged, cheeks, dark, freckles, light, lines, shaven, wears
from hero_paint import band
from hero_sculpt import CLOTH, HAIR, rbox
from mesh import V, solid, ss
from pirates_paint import body
from villagers import coat, girth, hatted, tall
from wardrobe import HAIRS, MANE, RIBBON, SACK, SASH, SCARF, Wardrobe


class Sailor(Wardrobe):
    def tousle(self, w=0.040, up=1.0, to=1, front=True, chart=None):
        """hair that has slept in a boat: it all goes the same way (`to` 1: over to the left), and no two ends agree"""
        self.under(1.06); L, bone = [], lambda a: 'hairF' if abs(a) < 50 else 'hairB' if abs(a) > 130 else 'hairL' if a > 0 else 'hairR'
        for i, a in enumerate(range(-170, 180, 38)): j = (i * 37 % 11) / 11 - 0.5; L.append(([(a, 78, 1.06), (a + 10 * to, 66, 1.32 + 0.06 * up), (a + 20 * to, 48 + 10 * j, 1.42 + 0.06 * up), (a + 32 * to, 32 + 16 * j, 1.48 + 0.14 * up)], w * 1.15, 0.5, 'hairT'))
        for a, e, r_ in ((-30, 70, 1.62), (40, 64, 1.70), (110, 72, 1.60), (-120, 66, 1.58)): L.append(([(a, 84, 1.10), (a, 82, 1.34), (a + 14 * to, 76, 1.52 + 0.04 * up), (a + 40 * to, e, r_ + 0.10 * up)], w, 0.5, 'hairT'))      # and some that will not lie down
        for i, a in enumerate(range(-172, 180, 34)):
            j = (i * 29 % 7) / 7 - 0.5
            if front or abs(a) > 56: L.append(([(a, 46, 1.03), (a + 6 * to, 26, 1.24), (a + 12 * to, 6 + 6 * j, 1.30), (a + 22 * to, -6 + 14 * j, 1.52 + 0.10 * up)] if abs(a) > 56 else [(a, 54, 1.03), (a + 8 * to, 42, 1.24), (a + 18 * to, 26, 1.28), (a + 28 * to, 14 + 6 * j, 1.34)], w, 0.5, bone(a)))
        for a in (96, 130, 164, -164, -130, -96): L.append(([(a, 10, 1.02), (a + 4 * to, -12, 1.18), (a + 8 * to, -28, 1.26), (a + 14 * to, -34, 1.46)], w * 0.9, 0.5, bone(a)))
        self.locks(L, wide=0.36, sharp=1.35, k0=0.35, rows=self.r(7, 11), chart=chart)
    def bun(self, o=V(0, 1.722, -0.096), r=0.050):
        """drawn back off the face and knotted"""
        self.under(1.06); L = []
        for a in (-150, -110, -72, -38, -8, 24, 58, 96, 138): e = 46 if abs(a) < 60 else 22 if abs(a) < 120 else -8; L.append(([(a, e, 1.03), (a * 1.04, e + 18, 1.16), (a * 1.10 if a else 6, 66, 1.18), (180 if a >= 0 else -180, 66, 1.16)], 0.046, 0.42, 'hairT'))
        self.locks(L, wide=0.5, sharp=2.4, k0=0.9, rows=self.r(7, 11)); p = rbox(o, (r, r * 0.92, r * 0.86), None, 2.1, self.r(9, 14), 0.8, None if self.hi else 'low'); self.b.grid('bun0', p, solid(self.sk, p.P, 'head'), 'hair', HAIR, group=92)
        self.locks([([(s * 40, 40, 1.03), (s * 56, 20, 1.18), (s * 64, -4, 1.20), (s * 66, -26, 1.32)], 0.018, 0.5, 'hairL' if s > 0 else 'hairR') for s in (1, -1)])
    def arms(self): self.bare_arms()
    def slv_(self): self.long_sleeves(1.02, True, 0.404, 0.006)


class Marlo(Sailor):
    """twenty; every scar has a better story than the truth"""
    PARTS = 'head hair neck shirt_ collar slv_ arms hands slacks boots sash_ scarf_'
    FIT_Y = tall(1.560, 1.180, 1.020, 0.555, 1.496); GIRTH = girth(0.98, 0.94, 1.02, 1.06, 0.8); HEAD, CHIN = (1.08, 0.96, 1.0), 1.557
    ARM = (0.148, 1.480, 0.276, 0.246, 1.00, 1.04); LEG = (0.092, 0.112, 0.98, 1.06); COLLAR = 0.150; EXTRA = [*HAIRS, *SASH, *SCARF]
    FACE = dict(eye=(0.0395, 1.5268, 0.0285, 0.0215), mouth=(1.4625, 0.0370), brow=0.0370, browW=1.15, iris=(0x12404a, 0x4fc0c0), line=0x3a180e, brows=0x9A4A1E)
    def hair(self): self.tousle(0.040, 1.0, 1)
    def scarf_(self): self.kerchief()


class Kaia(Sailor):
    """twenty-eight, straight-backed; she does not miss"""
    PARTS = 'head hair cloth neck vest collar fray bare_arms wraps hands cropped shins sandals waist sash_ earrings'
    FIT_Y = tall(1.590, 1.215, 1.055, 0.572, 1.528); GIRTH = girth(1.00, 0.88, 0.96, 0.98, 0.9); HEAD, CHIN = (1.06, 0.93, 1.0), 1.588; BARE_ARMS = SHOES = True; BUST = 0.014; LOW = 0.40
    ARM = (0.138, 1.508, 0.284, 0.254, 1.00, 0.98); LEG = (0.092, 0.106, 0.98, 1.00); COLLAR = 0.180; EXTRA = [*HAIRS, *MANE, *RIBBON, *SASH]
    FACE = dict(eye=(0.0390, 1.5270, 0.0280, 0.0200), mouth=(1.4615, 0.0330), brow=0.0345, browW=1.1, iris=(0x3a1c0a, 0xb87a30), line=0x140c10, brows=0x1C1418)
    def hair(self): self.under(1.04); self.mane(1.080, 6, 0.046, 1.06, wave_=0.008, hat=True); self.framed(0.026)
    def cloth(self): self.headscarf(30)
    def wraps(self): self.armband(0.380, 0.455, 0.0325, 'bracer')
    def waist(self): self.strap_belt()


class Wim(Sailor):
    """a big lad; apologises to what he has just knocked over"""
    PARTS = 'head hair stub neck vest bare_arms wraps hands slacks boots waist braces'
    FIT_Y = tall(1.610, 1.190, 1.020, 0.552, 1.544); GIRTH = girth(1.26, 1.34, 1.42, 1.44, 0.9); HEAD, CHIN = (1.12, 1.06, 1.02), 1.607; BARE_ARMS = True; JAW = 0.22; CHEEK = 0.4; BELLY = 0.018
    ARM = (0.200, 1.526, 0.290, 0.258, 1.66, 1.34); LEG = (0.108, 0.136, 1.28, 1.22); EXTRA = [*HAIRS]
    FACE = dict(eye=(0.0400, 1.5262, 0.0250, 0.0205), mouth=(1.4605, 0.0390), brow=0.0370, browW=1.4, iris=(0x1c3a5a, 0x6aa4d0), line=0x3a2010, brows=0xB08A3A)
    def hair(self):
        self.under(1.07)
        self.locks([([(a, 62, 1.05), (a * 0.8, 74, 1.26), (a * 0.5 + 10, 80, 1.44), (40, 72 - abs(a) * 0.1, 1.62)], 0.040, 0.5, 'hairT') for a in (-70, -30, 10, 50, 90, 150, -140)] + [([(a, 50, 1.03), (a + 6, 38, 1.18), (a + 14, 24, 1.20), (a + 22, 18, 1.28)], 0.032, 0.5, 'hairF') for a in (-44, -18, 8, 32)], wide=0.4, sharp=1.4, k0=0.4, rows=self.r(6, 10))
    def stub(self): self.big_nose(1.0, 1.10)
    def wraps(self): self.armband(0.350, 0.455, 0.0340, 'bracer')
    def waist(self): self.strap_belt(); self.buckle(size=1.3)
    def braces(self): self.sling(1, 0.0165, chart='strap'); self.sling(-1, 0.0165, chart='strap', group=171, name='slinh')


class Sunny(Sailor):
    """thirty, unhurried; she has never been out-drawn or out-napped"""
    PARTS = 'head hair hat neck shirt_ slv_ collar arms hands gathered_ boots waist sling earrings'
    FIT_Y = tall(1.570, 1.200, 1.040, 0.564, 1.508); GIRTH = girth(1.04, 0.92, 0.98, 0.98, 0.9); HEAD, CHIN = (1.07, 0.95, 1.0), 1.568; BUST = 0.013
    ARM = (0.138, 1.490, 0.278, 0.248, 0.98, 0.98); LEG = (0.094, 0.110, 1.00, 1.04); COLLAR = 0.160; EXTRA = [*HAIRS, *RIBBON]
    FACE = dict(eye=(0.0392, 1.5270, 0.0285, 0.0185), mouth=(1.4625, 0.0370), brow=0.0370, iris=(0x4a2a10, 0xc08a40), line=0x3a2010, brows=0xB89A5A)
    def hair(self): self.bun(V(0, 1.560, -0.140), 0.046); self.framed(0.022)
    def hat(self): self.straw(0.232, 12, tails=1)
    def gathered_(self): self.gathered(0.300, 1.02)
    def waist(self): self.strap_belt(); self.buckle()


class Nell(Sailor):
    """twenty-four; she talks to fish and reports what they say"""
    PARTS = 'head hair goggles_ neck roll shirt slv_ arms hands breeches boots waist pack_ straps'
    FIT_Y = tall(1.575, 1.200, 1.040, 0.564, 1.512); GIRTH = girth(0.98, 0.86, 0.94, 0.96, 0.9); HEAD, CHIN = (1.07, 0.95, 1.0), 1.573; BUST = 0.012
    ARM = (0.136, 1.494, 0.280, 0.250, 0.92, 0.98); LEG = (0.090, 0.104, 0.92, 1.04); EXTRA = [*HAIRS, SACK]
    FACE = dict(eye=(0.0395, 1.5270, 0.0300, 0.0245), mouth=(1.4635, 0.0320), brow=0.0385, iris=(0x14305a, 0x5a9ae0), line=0x24140e, brows=0x3A2A22)
    def hair(self): self.bun()
    def goggles_(self): self.goggles(V(0, 1.640, 0.118), 0.038, 0.029, -34)
    def roll(self): from cast import Fitch; Fitch.roll(self)
    def shirt(self): self.shirt_()
    def waist(self): self.strap_belt()
    def pack_(self):
        o = V(0, 1.150, -0.178); p = rbox(o, (0.086, 0.108, 0.056), None, 3.2, self.r(12, 18), 0.5, None if self.hi else 'low'); self.b.grid('sack0', p, solid(self.sk, p.P, 'chest'), 'sack', CLOTH, group=178); p = rbox(o + V(0, 0.070, -0.012), (0.090, 0.044, 0.058), None, 3.0, self.r(12, 18), 0.4, 'low'); self.b.grid('sack1', p, solid(self.sk, p.P, 'chest'), 'strap', CLOTH, group=179)
    def straps(self): self.sling(1, 0.0120); self.sling(-1, 0.0120, group=171, name='slinh')


class Bram(Sailor):
    """seventy and louder than the weather"""
    PARTS = 'head stubble nose_ beard_ neck shirt_ coat_sleeves collar lapels skirts arms hands breeches boots sash_'
    FIT_Y = tall(1.540, 1.150, 0.990, 0.538, 1.480); GIRTH = girth(1.14, 1.20, 1.16, 1.14, 0.95); HEAD, CHIN = (1.10, 1.02, 1.02), 1.537; JAW = 0.10; CHEEK = 0.4; BELLY = 0.022
    ARM = (0.160, 1.462, 0.272, 0.242, 1.16, 1.12); LEG = (0.098, 0.122, 1.08, 1.08); COLLAR = 0.130; EXTRA = [*HAIRS, *SASH, ('beard', 'head', V(0, 1.425, 0.070), 'head')]
    FACE = dict(eye=(0.0390, 1.5262, 0.0245, 0.0165), mouth=(1.4600, 0.0370), brow=0.0350, browW=1.8, iris=(0x2a3a5a, 0x8ab0d8), line=0x2a1a14, brows=0xE4E0E8)
    def nose_(self): self.big_nose(1.02, 1.16)
    def beard_(self): self.short(0.032, 0.10, 2); self.whiskers(1.35, 0.044, round_=0.25); self.tache(60, -48, 0.014, 6, 1.44)
    def coat_sleeves(self): self.long_sleeves(1.04, False, 0.345); CAST['odessa'].turned(self)


class Pem(Deep):
    """seventeen; if a lamp is out, they will hear about it"""
    PARTS = 'head hair hood neck shirt_ slv_ bare_arms hands smock legs_ boots waist'
    GOWN = True; FIT_Y = tall(1.330, 1.015, 0.865, 0.462, 1.276); GIRTH = girth(0.98, 0.94, 0.94, 0.94); HEAD, CHIN = (1.13, 0.99, 1.0), 1.327
    ARM = (0.124, 1.262, 0.230, 0.206, 0.90, 0.94); LEG = (0.082, 0.096, 0.88, 0.98); EXTRA = [*HAIRS]
    FACE = dict(eye=(0.0400, 1.5255, 0.0300, 0.0275), mouth=(1.4630, 0.0310), brow=0.0400, iris=(0x1c3a1a, 0x7ab84a), line=0x2a140c, brows=0x5A2E20); CHART = dict(dress=(600, 230))
    def hair(self):
        self.under(1.0); self.locks([([(a, 50, 1.03), (a - 8, 38, 1.19), (a - 20, 22, 1.21), (a - 30, 10 + 5 * (i % 2), 1.32)], 0.032, 0.5, 'hairF') for i, a in enumerate((44, 24, 4, -14))] + [([(s * 40, 40, 1.03), (s * 52, 20, 1.19), (s * 58, -6, 1.22), (s * 60, -26, 1.36 + 0.1 * k)], 0.030, 0.5, S) for s, S, k in ((1, 'hairL', 1), (-1, 'hairR', 0))], wide=0.35, sharp=1.35, k0=0.4, rows=self.r(7, 11))
    def slv_(self): self.long_sleeves(1.06, True, 0.400, 0.010)
    def smock(self): self.gown(0.520, 0.92, waves=6)
    def legs_(self): self.trousers([(0.765, 0.0830, 0.093, 0.098), (0.690, 0.0800, 0.084, 0.086), (0.600, 0.0740, 0.076, 0.076), (0.468, 0.0660, 0.070, 0.070), (0.330, 0.0600, 0.062, 0.064), (0.270, 0.0540, 0.056, 0.060)])
    def waist(self): self.strap_belt(a=0.1330, f=0.1060, bk=0.1060)


class Dax(Sailor):
    """forty; sold his other eye twice"""
    PARTS = 'head stubble crest_ neck shirt_ coat_sleeves collar lapels skirts arms hands breeches boots sash_ tricorn_ earrings'
    FIT_Y = tall(1.600, 1.215, 1.055, 0.572, 1.534); GIRTH = girth(0.98, 0.94, 1.08, 1.12, 0.8); HEAD, CHIN = (1.05, 0.94, 1.0), 1.597; JAW = 0.10
    ARM = (0.156, 1.516, 0.286, 0.256, 1.04, 1.06); LEG = (0.092, 0.114, 1.0, 1.06); COLLAR = 0.190; EXTRA = [*HAIRS, *SASH]
    FACE = dict(eye=(0.0385, 1.5268, 0.0255, 0.0150), mouth=(1.4610, 0.0380), brow=0.0310, browW=1.4, iris=(0x3a100c, 0xc0523a), line=0x140c10, brows=0x1C1418, mark='patch')
    def crest_(self): self.locks([([(180, e, 1.02), (180, e - 12, 1.26), (180, e - 26, 1.40), (178, e - 40, 1.62)], 0.036, 0.5, 'hairB') for e in (40, 22, 4, -12)], wide=0.4, sharp=1.35, k0=0.3)
    def coat_sleeves(self): self.long_sleeves(1.02, False, 0.345); CAST['odessa'].turned(self)
    def tricorn_(self): self.tricorn(1.05, 1.45, 1.06)


def coated(col, trim, edge, under):
    def more(cv, c): coat(cv, col, trim, edge, under); b = cv.on('cuff'); b.lay(trim, np.maximum(band(b.v - 0.20, 0.035), band(b.v - 0.84, 0.045))); b.done()
    return more


def dax_more(cv, c): coated(0x8A1A2A, 0xD9A23A, 0.062, 0xF0E8D0)(cv, c); hatted(cv, 0x2A2A34, 0xE8483A)


def pem_more(cv, c):
    G, T = 0x3A7A4A, 0xFFD88A; b = cv.on('hood', chart=True); v, u = b.v, b.u; n = cv.noise(u * 7, v * 6, 1); b.lay(dark(G), 0.5 * ss(0.44, 0.35, n)); b.lay(light(G), 0.35 * ss(0.60, 0.68, n)); b.lay(dark(G, 1.4), 1.0 * (v < 0.17)); b.lay(T, band(v - 0.262, 0.0110)); b.done()
    b = cv.on('dress'); k = (b.v < 0.94) * 1.0; b.lay(T, k * band(b.y - 0.540, 0.0050)); b.done()


def ribbed(*parts, col, k=26):
    def more(cv, c):
        b = cv.on(*parts); q = (b.u * k * 2) % 1; b.lay(dark(col), 0.45 * ss(0.22, 0.06, np.minimum(q, 1 - q))); b.done()
    return more


def nell_more(cv, c): ribbed('roll', col=0x4A7AD8)(cv, c); b = cv.on('neck'); b.lay(0x4A7AD8, ss(1.338, 1.330, b.y)); b.done(); b = cv.on('shirt'); a, X, Y, k = body(b); b.lay(0x9FE8FF, k * np.maximum(band(Y - 1.165, 0.0075), band(Y - 1.140, 0.0035))); b.done()


wears('marlo', dict(skin='fair', hair=0xD9702E, ch=dict(shirt=0xFFF0D8, slv=0xFFF0D8, sleeve=0xFFF0D8, collar=0xFFF0D8, trousers=0x3A6A9A, boot=0x6A4A34, boottop=0x8B6449, scarf=0x4FC0B4, sash=0x4FC0B4, belt=0x4FC0B4), silk_belt=True, low=0.36, seed=31, face=lambda b, c, cv: (cheeks(b, c, 0.45), freckles(b, c, 0.45), lines(b, c, [(0.046, 1.5080), (0.060, 1.4960)], [0.0005, 0.0016], 0.8, 0xB8604A, -1))))
wears('kaia', dict(skin='brown', hair=0x1E1A22, ch=dict(shirt=0xF2C23E, sleeve=0xF2C23E, collar=0xF2C23E, trousers=0x2F6A6A, hem=0x5A8A86, bandana=0xE0432F, ribbon=0xE0432F, sash=0xE0432F, belt=0x5E3828, bracer=0xEADBBC, boot=0x6E4228, boottop=0x905A3A), bare=True, laces=0xF4E8D0, placket=False, low=0.42, mud=False, own=dict(hridge=0x5A5260, hlight=0x3A3440, htip=0x2E2834), bare_charts=('bracer',), face=lambda b, c, cv: cheeks(b, c, 0.35)))
wears('wim', dict(skin='tan', hair=0xE8C050, ch=dict(shirt=0xD9483A, sleeve=0xD9483A, trousers=0x4A4A5A, boot=0x3A3032, boottop=0x504447, belt=0x6A4630, strap=0x6A4630, bracer=0xF0E4D0), bare=True, stripe=0xFFF4E8, pitch=0.058, placket=False, low=0.36, bare_charts=('bracer',), nose_red=0.6, face=lambda b, c, cv: (cheeks(b, c, 0.8), freckles(b, c, 0.5))))
wears('sunny', dict(skin='tan', hair=0xF6E2A8, ch=dict(shirt=0xFF9A4A, slv=0xFF9A4A, sleeve=0xFFF4D6, collar=0xFFF4D6, trousers=0x5A4A3A, boot=0x4A342A, boottop=0x64493D, straw=0xE8D088, ribbon=0xE0642E, belt=0x5E3828, strap=0x5E3828), low=0.36, seed=17, own=dict(hridge=0xFFFBE8, hlight=0xFFF4D0), face=lambda b, c, cv: (cheeks(b, c, 0.6), freckles(b, c, 0.6))))
wears('nell', dict(skin='fair', hair=0x4A3428, ch=dict(shirt=0x4A7AD8, slv=0x4A7AD8, sleeve=0x9FD8F0, rib=0x4A7AD8, trousers=0x24344A, boot=0x2A3850, boottop=0x3D4E6B, sole=0x18202E, belt=0x9FD8F0, strap=0x5E4636, sack=0x7A92B0, glass=0x9FE8FF), placket=False, low=0.36, mud=False, more=nell_more, face=lambda b, c, cv: (cheeks(b, c, 0.55), freckles(b, c, 0.35))))
wears('bram', dict(skin='sun', hair=0xE6E2EA, ch=dict(shirt=0x5A3A8A, slv=0x5A3A8A, coat=0x5A3A8A, lapel=0x5A3A8A, sleeve=0x6E4EA0, collar=0x8A6AB4, trousers=0x3A3A5A, boot=0x33303C, boottop=0x484453, sash=0xE8B84A, belt=0xE8B84A), silk_belt=True, shaved=0.03, low=0.42, mud=False, more=coated(0x5A3A8A, 0xFFD070, 0.066, 0xD8CCE8), nose_red=0.7, face=lambda b, c, cv: (aged(b, c, 0.95), cheeks(b, c, 0.5))))
wears('pem', dict(skin='fair', hair=0x7A4430, ch=dict(shirt=0x6AB04A, slv=0x6AB04A, sleeve=0xFFD88A, dress=0x4A8A3A, hood=0x3A7A4A, trousers=0x6A5A3A, boot=0x5A3A2A, boottop=0x77503D, belt=0x5E3828), placket=False, gown_y=0.520, low=0.40, mud=False, more=pem_more, face=lambda b, c, cv: (cheeks(b, c, 0.6), freckles(b, c, 0.8))))
wears('dax', dict(skin='deep', hair=0x1E1A22, ch=dict(shirt=0x8A1A2A, slv=0x8A1A2A, coat=0x8A1A2A, lapel=0x8A1A2A, sleeve=0xA8283A, collar=0xF0E8D0, trousers=0x2A2A34, boot=0x241E22, boottop=0x352E33, sole=0x1A1618, crown=0x2A2A34, brim=0x2A2A34, sash=0xE8483A, belt=0xE8483A), silk_belt=True, shaved=0.40, low=0.44, mud=False, own=dict(hridge=0x5A5260, hlight=0x3A3440, htip=0x2E2834), more=dax_more, face=lambda b, c, cv: (shaven(b, cv, 0x3A2620, 0.30), lines(b, c, [(0.022, 1.4940), (0.034, 1.4840), (0.0390, 1.4660)], [0.0006, 0.0016, 0.0005], 0.7))))
CAST.update(marlo=Marlo, kaia=Kaia, wim=Wim, sunny=Sunny, nell=Nell, bram=Bram, pem=Pem, dax=Dax)
