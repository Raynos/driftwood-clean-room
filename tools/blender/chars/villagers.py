"""villagers.py: the people of the camp, the port and the stilts (V3, lane hero), out of the wardrobe (wardrobe.py).

The pictures: docs/v3/art/cast/<name>.jpg. Who they are is what they sound like (tools/voice/cast.json). Each is a list of
garments, a page of measures and a page of colours; what only one of them has is written with that one.
Importing this adds them to CAST and PAINT.
"""
import math

import numpy as np

from cast import CAST, Nana
from cast_paint import button, sprig
from folk_paint import aged, cheeks, dark, freckles, light, lines, lips, mix, shaven, tired, wears
from hero_paint import band
from hero_sculpt import CLOTH, GOLD, HAIR, hp, rbox, rx, ry, rz, torso_at
from mesh import V, chain, solid, ss, tube
from paint import curve
from pirates_paint import body
from wardrobe import HAIRS, MANE, RIBBON, SACK, SASH, SCARF, Wardrobe


def tall(chin, waist, hip, knee, neck):
    """heights as drawn -> as worn, from the five that matter; `neck` is the pit of the neck, 0.02 to 0.06 under the chin"""
    return [(-1, -1), (0.09, 0.093), (0.30, knee * 0.665), (0.468, knee), (0.845, hip), (0.971, waist), (1.12, waist + (neck - waist) * 0.46), (1.322, neck), (1.36, neck + (chin - neck) * 0.34), (1.424, chin + 0.004), (3, chin + 1.58)]


def girth(belly, waist, chest, shoulder, deep=1.0):
    """how wide the trunk is against the drawing's, from the hips up; `deep`: how thick against how wide"""
    d = lambda k: (k, 1 + (k - 1) * deep); return [(0.0, *d(belly)), (0.86, *d(belly)), (0.971, *d(waist)), (1.12, *d((waist + chest) / 2)), (1.21, *d(chest)), (1.27, *d(shoulder)), (1.32, *d(1 + (shoulder - 1) * 0.8)), (2, 1, 1)]


# ================================================================================================= the camp
class Juno(Wardrobe):
    """thirty-odd, a painter, always half looking at something else"""
    PARTS = 'head curls hat neck shirt collar arms hands baggy shins shoes ropebelt sling satchel_'
    FIT_Y = tall(1.440, 1.110, 0.955, 0.510, 1.388); GIRTH = girth(1.00, 0.90, 0.94, 0.94); HEAD, CHIN = (1.10, 0.97, 1.0), 1.438
    ARM = (0.127, 1.374, 0.250, 0.216, 0.90, 0.94); LEG = (0.090, 0.106, 0.90, 0.98); COLLAR = 0.056; SHOES, LOW = True, 0.40; BUST = 0.012
    EXTRA = [*HAIRS, *RIBBON, SACK]
    FACE = dict(eye=(0.0395, 1.5270, 0.0295, 0.0265), mouth=(1.4640, 0.0350), brow=0.0390, iris=(0x1e0e0a, 0x6a3a1c), line=0x1c0e0c)
    def curls(self): self.cloud(4, 1.0, seed=4, n=1.2, w=0.036, skip=lambda a, e: (abs(a) > 84 and e > 30) or (abs(a) > 60 and e > 70) or (abs(a) > 118 and e > -14))
    def hat(self): self.straw(0.244, 52, V(0, 1.606, -0.074), 1.0, 8, tails=1)
    def satchel_(self): self.satchel(1, V(0.176, 0.850, 0.030), brushes=4)
    def arms(self): self.bare_arms(); self.armband(0.418, 0.450, 0.0330, 'gold', mark=GOLD, sides='R', v=(0.6, 0.9)); self.armband(0.425, 0.446, 0.0330, 'rope', sides='L')


def juno_face(b, c, cv):
    cheeks(b, c, 0.35); freckles(b, c, 0.6); f = (b.z > 0.02).astype(float); b.lay(0xF4C23A, 0.95 * f * b.stroke(curve((0.050, 1.4900), (0.057, 1.4820), (0.056, 1.4740)), [0.0042, 0.0058, 0.0020], b.x, b.y, 0.4)); b.lay(0x4FA0B0, 0.95 * f * b.stroke(curve((0.066, 1.4860), (0.069, 1.4800)), [0.0024, 0.0030], b.x, b.y, 0.4))


def daubs(cv, part, spots):
    """paint wiped off on whatever was nearest: three strokes of one colour each time"""
    b = cv.on(part); f = (b.n[:, 2] > 0).astype(float)
    for x, y, col, a in spots:
        for i in range(3): dx = (i - 1) * 0.0125; b.lay(col, 0.92 * f * b.stroke(curve((x + dx - 0.014 * a, y - 0.022), (x + dx, y), (x + dx + 0.012 * a, y + 0.024 - 0.006 * i)), [0.0030, 0.0062, 0.0014], b.x, b.y, 0.35))
    b.done()


def juno_more(cv, c):
    daubs(cv, 'trousers', ((0.120, 0.600, 0xE8D8B0, 1), (-0.100, 0.520, 0xE4602E, -1), (0.090, 0.470, 0x4FA8A8, 1), (-0.130, 0.660, 0xE8D8B0, 1), (0.065, 0.720, 0xF0C040, -1))); daubs(cv, 'shirt', ((0.088, 1.125, 0xD84A3A, 1), (-0.080, 1.080, 0x3A98A8, -1), (-0.045, 1.185, 0xF4F0DC, 1)))


wears('juno', dict(skin='brown', hair=0x2E211F, ch=dict(shirt=0xE9A92E, trousers=0x2C6A6A, hem=0x7E9E98, boot=0xE8DAC0, boottop=0xE8DAC0, sole=0xC49A5E, ribbon=0xC0392B, belt=0xD2AA6C, sash=0xD8B47A, scalp=0x221716), low=0.42, mud=False, own=dict(hridge=0x6A4C44, hlight=0x4C3630, htip=0x3E2A26), face=juno_face, more=juno_more))


# ================================================================================================= the port
class Odessa(Wardrobe):
    """forty-odd; the harbour is hers, and so are the mooring fees"""
    PARTS = 'head hair neck shirt_ coat_sleeves collar lapels skirts arms hands breeches boots sash_ tricorn_ earrings whistle'
    FIT_Y = tall(1.578, 1.205, 1.045, 0.562, 1.518); GIRTH = girth(1.02, 0.94, 1.02, 1.04, 0.8); HEAD, CHIN = (1.06, 0.94, 1.0), 1.576
    ARM = (0.142, 1.504, 0.276, 0.242, 1.0, 1.0); LEG = (0.092, 0.112, 1.0, 1.02); COLLAR = 0.186; BUST = 0.014
    EXTRA = [*HAIRS, *MANE, *SASH]
    FACE = dict(eye=(0.0390, 1.5270, 0.0270, 0.0165), mouth=(1.4620, 0.0330), brow=0.0290, browW=1.25, iris=(0x2a120a, 0x9a5a2a), line=0x1e0e10)
    CHART = dict(lapel=(80, 120), coat=(560, 220), slv=(160, 120))
    def hair(self):
        self.under(1.0); self.mane(1.075, 5, 0.062, 1.12, wave_=0.007, hat=True); k = dict(wide=0.35, sharp=1.35, k0=0.35, rows=self.r(8, 13))
        for s, S in ((1, 'hairL'), (-1, 'hairR')):
            self.locks([([(s * 14, 46, 1.02), (s * 34, 40, 1.17), (s * 56, 24, 1.22), (s * 70, 2, 1.24), (s * 76, -22, 1.32), (s * 80, -40, 1.62), (s * 74, -52, 1.98)], 0.040, 0.45, S), ([(s * 60, 34, 1.02), (s * 82, 14, 1.21), (s * 94, -10, 1.28), (s * 98, -32, 1.56), (s * 94, -48, 1.96), (s * 86, -56, 2.36)], 0.046, 0.45, S), ([(s * 92, 18, 1.02), (s * 108, -4, 1.22), (s * 116, -26, 1.36), (s * 114, -44, 1.78), (s * 104, -54, 2.30)], 0.046, 0.45, S)], **k)
        self.framed(two='hair2')
    def coat_sleeves(self): self.long_sleeves(1.02, False, 0.345); self.turned()
    def turned(self):
        """wide cream cuffs, turned back to the elbow"""
        sk, b = self.sk, self.b
        for s, S in ((1, 'L'), (-1, 'R')): sh = sk.at('arm' + S); d = sk.at('fore' + S) - sh; d = d / np.linalg.norm(d); p = self.ring(sh, d, [(0.300, 0.0480), (0.302, 0.0615), (0.312, 0.0650), (0.372, 0.0610), (0.380, 0.0560), (0.372, 0.0400)], self.r(10, 18)); b.grid('cuff' + S, p, chain(sk, p.P, ['fore' + S, 'twist' + S], 0.04), 'sleeve', CLOTH, group=73 if s > 0 else 74)
    def arms(self): self.bare_arms()
    def tricorn_(self): self.tricorn(1.05, 1.45, 1.06)
    def whistle(self):
        self.necklace((), 1.0, 0.150, top=1.300); o = torso_at(0, 1.140, True, 0.016); p = tube([o + V(0, 0.018, 0), o + V(0, -0.024, 0.004)], [0.0085, 0.0085], C=self.r(6, 9), up=(1, 0, 0)); self.b.grid('necklace1', p, solid(self.sk, p.P, 'chest'), 'gold', GOLD, group=165, v=(0.3, 0.6)); p = rbox(o + V(0.008, -0.020, 0.004), (0.013, 0.010, 0.008), None, 3, 8, 0.4, 'low'); self.b.grid('necklace2', p, solid(self.sk, p.P, 'chest'), 'gold', GOLD, group=166, v=(0.3, 0.6))


def coat(cv, col, trim, edge=0.054, under=0xF0E4CC, ys=(0.880, 0.780, 0.680, 0.580), swirls=True, tones=(0xB9801F, 0xE9B23C, 0xFFE9A4), show=None):
    """a coat over a shirt: the opening down its front, braid on every edge, buttons, a pattern round the hem"""
    from captains_paint import bound, coat_top, skirt, sleeves
    from pirates_paint import swirl
    D, L = dark(col), light(col, 0.8); r = np.random.default_rng(23); e = [edge * k for k in (0.86, 0.94, 1.08, 1.18, 1.22)]
    def below(b, k, x, Y): b.lay(under, k); b.lay(dark(under, 0.7), 0.8 * k * band(np.abs(x) - 0.004, 0.0010)); show and show(b, k, x, Y)
    for ch in ('shirt',): cv.on(ch).fill(col).done()
    b = cv.on('shirt'); F, d, ax, Y, k = coat_top(b, col, D, L, trim, r, below, e)
    for y0 in (1.200, 1.130, 1.060): button(b, F, ax, Y, edge + 0.028, y0, 0.0092, tones)
    b.done(); bound(cv, D, trim); sleeves(cv, D, L, r)
    b = cv.on('coat')
    if b.m.any():
        O, ed, ax, y = skirt(cv, b, col, D, L, trim, r, [(0.478, 0.0953), (0.54, 0.0936), (0.66, 0.0898), (0.78, 0.0845), (0.88, 0.0792), (0.95, 0.0700), (0.99, 0.0636)], ys, 0.485, tones)
        if swirls: swirl(b, O, ed, y, 0.022, 0.502, 1, 1, 0.062, trim, 0.0036); swirl(b, O * (b.z < 0), ax, y, 0.022, 0.502, 1, 1, 0.062, trim, 0.0036)
        b.lay(trim, O * band(y - 0.4860, 0.0062)); b.lay(D, 0.8 * O * band(y - 0.4945, 0.0012)); b.lay(dark(col, 1.35), 1 - O); b.done()


def sleeved(cv, col):
    """a waistcoat: past the armhole it is the sleeve of the shirt under it"""
    b = cv.on('shirt'); a, X, Y, k = body(b); o = 1 - k; b.lay(col, o); w = ((b.u - 0.64) % 0.18) / 0.17; b.lay(dark(col), 0.55 * o * (b.u > 0.638) * ss(0.44, 0.34, cv.noise(w * 7, b.v * 2, 2))); b.lay(dark(col), 0.8 * k * ss(0.965, 1.0, k) * ss(0.2, 0.0, o) * 0); b.done()


def hatted(cv, col, trim):
    b = cv.on('hat0'); b.lay(light(col), 0.45 * ss(0.4, 0.95, b.n[:, 1])); b.lay(dark(col), 0.6 * ss(0.44, 0.36, cv.noise(b.u * 14, b.v * 5, 1))); b.lay(trim, band(b.v - 0.10, 0.06)); b.done()
    b = cv.on('hat1'); v = b.v; b.lay(light(col), 0.45 * ss(0.58, 0.68, cv.noise(b.u * 20, v * 5, 1))); b.lay(dark(col), 0.6 * ss(0.44, 0.36, cv.noise(b.u * 16 + 3, v * 4, 2))); b.lay(trim, band(v - 0.50, 0.050)); b.lay(dark(trim), 0.9 * np.maximum(band(v - 0.562, 0.010), band(v - 0.438, 0.010))); b.done()


def odessa_more(cv, c):
    T = 0x24606E; coat(cv, T, 0xE0A83A); hatted(cv, T, 0xE0A83A)
    b = cv.on('cuff'); b.lay(0xBCA586, 0.7 * ss(0.30, 0.0, b.v)); b.lay(0xE0A83A, band(b.v - 0.76, 0.045)); [button(b, 1.0, (b.u - u0) * 0.38, b.v * 0.09, 0, 0.040, 0.0085) for u0 in (0.22, 0.72)]; b.done()


def odessa_face(b, c, cv):
    cheeks(b, c, 0.25); lips(b, 0x9A4A3C, 0.55); lines(b, c, [(0.024, 1.5060), (0.040, 1.5010), (0.058, 1.5050)], [0.0004, 0.0012, 0.0004], 0.5); lines(b, c, [(0.020, 1.4920), (0.030, 1.4800)], [0.0004, 0.0013], 0.5); lines(b, c, [(0.0050, 1.5520), (0.0075, 1.5620)], [0.0007, 0.0004], 0.6); f = (b.z > 0.02).astype(float)
    b.lay(0x6A3A2A, 0.55 * f * ss(1.10, 0.75, np.hypot((np.abs(b.x) - 0.042) / 0.030, (b.y - 1.5400) / 0.0085)))


wears('odessa', dict(skin='brown', hair=0x2A2024, hair2=0xD2CED6, ch=dict(shirt=0x24606E, slv=0x24606E, collar=0xEADBC0, lapel=0x24606E, coat=0x24606E, sleeve=0xEFE2C8, trousers=0x3E2C30, boot=0x7A452A, boottop=0x8A5232, belt=0xDDA436, sash=0xDDA436, crown=0x24606E, brim=0x24606E), silk_belt=True, low=0.45, mud=False, own=dict(hridge=0x6E5A60, hlight=0x4A3C42, htip=0x3A2E34), face=odessa_face, more=odessa_more))


class Tully(Wardrobe):
    """twenty-odd; builds boats, and most of them float"""
    PARTS = 'head hair whiskers_ bandana neck shirt collar bare_arms hands slacks boots waist work mallet'
    FIT_Y = tall(1.520, 1.150, 0.990, 0.540, 1.462); GIRTH = girth(1.14, 1.10, 1.24, 1.26, 0.8); HEAD, CHIN = (1.10, 1.00, 1.0), 1.518; JAW = 0.10
    ARM = (0.166, 1.448, 0.268, 0.238, 1.34, 1.18); LEG = (0.098, 0.124, 1.16, 1.12); COLLAR = 0.130
    EXTRA = [*HAIRS, *RIBBON, ('pouch', 'hips', V(0.112, 0.905, 0.120), 'x')]; CHART = dict(apron=(270, 220))
    FACE = dict(eye=(0.0400, 1.5270, 0.0275, 0.0240), mouth=(1.4630, 0.0400), brow=0.0385, browW=1.45, iris=(0x3a2410, 0xa8823a), line=0x2e140c, brows=0x6a2c16)
    def hair(self):
        self.locks([([(-8, 46, 1.04), (10, 40, 1.24), (32, 26, 1.32), (52, 14, 1.44)], 0.044, 0.45, 'hairF'), ([(14, 46, 1.04), (34, 34, 1.26), (56, 18, 1.36), (72, 14, 1.60)], 0.042, 0.45, 'hairF'), ([(-12, 46, 1.04), (-30, 38, 1.24), (-50, 22, 1.28), (-64, 6, 1.36)], 0.044, 0.45, 'hairF'), ([(-2, 48, 1.04), (-10, 32, 1.24), (-20, 18, 1.24), (-34, 8, 1.26)], 0.030, 0.45, 'hairF'), ([(40, 40, 1.03), (60, 22, 1.24), (76, 4, 1.30), (88, -6, 1.52)], 0.038, 0.45, 'hairL'), ([(-44, 40, 1.03), (-64, 20, 1.24), (-78, 0, 1.30), (-90, -8, 1.50)], 0.038, 0.45, 'hairR')])
        for s, S in ((1, 'hairL'), (-1, 'hairR')): self.locks([([(s * a, 10, 1.00), (s * (a + 4), -8, 1.18), (s * (a + 8), -24, 1.28), (s * (a + 14), -30, 1.52)], 0.036, 0.5, S) for a in (72, 96, 120, 144)])
        self.locks([([(a, 4, 1.00), (a + 3, -14, 1.18), (a + 6, -32, 1.24), (a + 12, -40, 1.42)], 0.040, 0.5, 'hairB') for a in (166, -174, -154)])
    def whiskers_(self): self.whiskers(0.42, 0.030); self.tache(30, -50, 0.012, end=1.12)
    def waist(self): self.strap_belt()
    def work(self): self.apron_(0.985, 0.620, 0.126, 0.146, bib=(1.185, 0.066), straps='crossed')
    def mallet(self):
        sk, b = self.sk, self.b; o = self.lap(0.098, 0.880, 0.020); W = lambda P: solid(sk, P, 'pouch') * 0.7 + solid(sk, P, 'hips') * 0.3; p = tube([o, o + V(0.004, -0.150, 0.006)], [0.0080, 0.0092], C=self.r(6, 8), up=(0, 0, 1), R=3); b.grid('sack0', p, W(p.P), 'wood', CLOTH, group=175, v=(0, 0.5)); p = rbox(o + V(0, 0.018, 0), (0.044, 0.024, 0.024), rz(3), 5.0, 12, 0.2, 'low'); b.grid('sack1', p, W(p.P), 'wood', CLOTH, group=176, v=(0.55, 1.0))
        a = hp(-92, 14, 1.13); p = tube([a + V(0, 0.010, -0.050), a + V(0, 0.002, 0.040), a + V(0, 0.000, 0.054)], [0.0052, 0.0052, 0.0008], C=6, up=(0, 1, 0)); b.grid('hat9', p, solid(sk, p.P, 'head'), 'brush', CLOTH, group=127, u=(0.5, 0.74))


def tully_more(cv, c):
    # the apron's row of pockets, and what is in them
    b = cv.on('apron'); x, y = b.x, b.y; D, T = 0x3C2014, 0xD9A25E
    b.lay(0x7A4A2C, 0.8 * (np.abs(x) < 0.118) * (y < 0.880) * (y > 0.775)); b.lay(D, 0.9 * (np.abs(x) < 0.120) * np.maximum(band(y - 0.880, 0.0018), band(y - 0.775, 0.0014)))
    for x0 in (-0.118, -0.050, 0.020, 0.118): b.lay(D, 0.9 * band(x - x0, 0.0015) * (y < 0.880) * (y > 0.775)); b.lay(T, 0.8 * b.stitch(x - x0 - 0.005, y, 0.010, 0.0012) * (y < 0.876) * (y > 0.778))
    for x0, w, col in ((-0.098, 0.006, 0xC9CCD4), (-0.080, 0.005, 0xC98D4E), (-0.066, 0.006, 0xC9CCD4), (-0.018, 0.012, 0xB8BCC8)): b.lay(col, (np.abs(x - x0) < w) * (y > 0.880) * (y < 0.912)); b.lay(D, 0.8 * band(np.abs(x - x0) - w, 0.0010) * (y > 0.880) * (y < 0.912))
    b.done(); b = cv.on('brush', chart=True); b.fill(0xF0B43A); b.lay(0xE8C8A0, (b.v > 0.76) * 1.0); b.lay(0x3A3038, (b.v > 0.93) * 1.0); b.done()


wears('tully', dict(skin='tan', hair=0x8A3A1C, ch=dict(shirt=0xEBDCBC, trousers=0x46503E, bandana=0x3C6A3C, ribbon=0x3C6A3C, apron=0x6A3C24, tie=0x5E3420, boot=0x84502C, brush=0xF0B43A, wood=0xC08A4E), apron_leather=True, laces=0x6A3C24, placket=False, low=0.36, face=lambda b, c, cv: (shaven(b, cv, 0x9A5030, 0.55), cheeks(b, c, 0.4), freckles(b, c, 0.8, 18)), more=tully_more))


class Marisol(Wardrobe):
    """forty-odd; fresh fish, fresh-ish fish"""
    PARTS = 'head hair neck shirt_ puffs_ bare_arms hands gown apr necklace_ shins clogs'
    GOWN = SHOES = True; LOW = 0.15; BOW = 1.6; BUST = 0.034; CHEEK = 0.55
    FIT_Y = tall(1.345, 1.000, 0.850, 0.455, 1.292); GIRTH = girth(1.22, 1.20, 1.30, 1.20, 0.95); BELLY = 0.012; HEAD, CHIN = (1.14, 1.03, 1.0), 1.341
    ARM = (0.148, 1.274, 0.236, 0.206, 1.36, 1.04); LEG = (0.094, 0.112, 1.12, 1.12); COLLAR = 0.0
    EXTRA = [('hairF', 'head', hp(-8, 58, 1.10), 'head'), ('hairT', 'head', hp(180, 62, 1.35), 'head'), ('hairL', 'head', hp(88, 20, 1.02), 'head'), ('hairR', 'head', hp(-86, 20, 1.02), 'head')]
    FACE = dict(eye=(0.0400, 1.5260, 0.0280, 0.0225), mouth=(1.4620, 0.0430), brow=0.0350, browW=1.35, iris=(0x22100c, 0x7a4022), line=0x1e0e10)
    CHART = dict(dress=(640, 260), hair=(330, 230))
    def gown(self): Wardrobe.gown(self, 0.215, 1.02)
    def hair(self): Nana.hair(self); self.locks([([(8, 58, 1.05), (22, 46, 1.26), (44, 28, 1.27), (62, 6, 1.24), (72, -6, 1.36)], 0.036, 0.5, 'hairL'), ([(2, 58, 1.05), (-14, 46, 1.24), (-36, 32, 1.25), (-56, 14, 1.22), (-68, 4, 1.34)], 0.032, 0.5, 'hairR')], wide=0.34, sharp=1.4, k0=0.4); self.locks([([(s * 58, 30, 1.03), (s * 74, 10, 1.24), (s * 78, -16, 1.26), (s * 70, -38, 1.42), (s * 78, -48, 1.68), (s * 86, -46, 1.78)], 0.024, 0.6, S) for s, S in ((1, 'hairL'), (-1, 'hairR'))], wide=0.3, sharp=1.5, k0=0.3, rows=self.r(8, 13))
    def puffs_(self): self.puffs(0.080)
    def apr(self): self.apron_(0.985, 0.500, 0.122, 0.176, bib=(1.050, 0.112), straps='crossed', round_=0.5)
    def necklace_(self): self.necklace(tuple(range(-88, 89, 22)) if self.hi else tuple(range(-88, 89, 22)), 1.15, 0.056, 'shell', 1.306, big=1.15, cord=False)


def marisol_more(cv, c):
    b = cv.on('apron'); x, y = b.x, b.y - 0.720; F = 0x3E6E9E; k = 1.0      # one blue fish and a bit of sea, sewn
    bod = (x / 0.062) ** 2 + (y / (0.028 * (1 + 0.25 * np.clip(-x / 0.06, -1, 1)))) ** 2; b.lay(F, k * ss(1.05, 0.95, bod)); tail = (x > 0.050) * (x < 0.092) * (np.abs(y) < (x - 0.046) * 0.72 + 0.003); b.lay(F, k * tail); b.lay(0x8FB8D8, 0.8 * k * (bod < 0.92) * band((np.hypot((x * 90) % 1 - 0.5, (y * 90 + np.floor(x * 90) * 0.5) % 1 - 0.5) - 0.36), 0.07) * (x > -0.030)); b.lay(0xF6E8CC, k * band(x + 0.030 - 0.25 * y * y / 0.03, 0.0018) * (np.abs(y) < 0.026)); d = np.hypot(x + 0.044, y - 0.006); b.lay(0xF6E8CC, k * (d < 0.0062)); b.lay(0x20303E, k * (d < 0.0036))
    b.lay(F, k * np.exp(-((np.abs(y - 0.032) / 0.010) ** 2)) * (np.abs(x - 0.004) < 0.018) * (y < 0.026 + 0.014 * (x + 0.02) / 0.04)); b.lay(F, k * (np.abs(x) < 0.078) * band(y + 0.052 - 0.006 * np.sin(x * 160), 0.0026)); b.done()
    b = cv.on('slv'); b.lay(light(0xE4654E, 1.4), 0.7 * ss(0.86, 0.95, b.v)); b.lay(dark(0xE4654E), 0.85 * band(b.v - 0.665, 0.03)); b.done(); b = cv.on('shell', chart=True); b.lay(0xFFC0A0, 0.6 * ss(0.4, 0.9, b.n[:, 1])); b.lay(0xA82A20, 0.6 * ss(0.0, -0.8, b.n[:, 1])); b.done()
    b = cv.on('hair', chart=True); b.done()


wears('marisol', dict(skin='tan', hair=0x2C2022, ch=dict(shirt=0xE4654E, slv=0xE4654E, dress=0xA6262C, apron=0xF0E2C8, tie=0xF0E2C8, shell=0xE2523E, boot=0xCB9450, sole=0x9A6A38), stitch=0xCB9450, trim=0xF2D9B4, gown_y=0.215, placket=False, seed=6, own=dict(hridge=0x6A5054, hlight=0x4A383C, htip=0x3A2A2E), face=lambda b, c, cv: (cheeks(b, c, 0.65), lips(b, 0xC22C30, 0.85), lines(b, c, [(0.021, 1.4930), (0.034, 1.4820), (0.0390, 1.4640)], [0.0006, 0.0016, 0.0005], 0.6)), more=marisol_more))


class Rook(Wardrobe):
    """twenty and tired; he dreams about crates"""
    PARTS = 'head stubble neck vest collar fray bare_arms wraps hands slacks boots waist coil_ satchel_ ring'
    FIT_Y = tall(1.600, 1.200, 1.040, 0.565, 1.524); GIRTH = girth(1.02, 1.00, 1.16, 1.24, 0.8); HEAD, CHIN = (1.06, 0.96, 1.0), 1.596; BARE_ARMS = True; JAW = 0.10
    ARM = (0.166, 1.510, 0.290, 0.258, 1.26, 1.20); LEG = (0.094, 0.118, 1.04, 1.10); COLLAR = 0.192; EXTRA = [SACK]
    FACE = dict(eye=(0.0390, 1.5265, 0.0265, 0.0150), mouth=(1.4615, 0.0360), brow=0.0330, browW=1.5, iris=(0x2a2a30, 0x8a94a0), line=0x2a1812, brows=0x2e2020)
    def wraps(self): self.armband(0.352, 0.452, 0.0330, 'bracer')
    def waist(self): self.strap_belt(); self.buckle(size=1.2)
    def coil_(self): self.coil(1, 2, 1.000, 0.0130); self.loops(-1, 3, 0.0125)
    def satchel_(self): self.satchel(-1, V(0.158, 0.895, 0.040), (0.020, 0.040, 0.034))
    def ring(self, *a, **k): return Wardrobe.ring(self, *a, **k) if a else self.earrings(0.0125, (1,))


wears('rook', dict(skin='tan', hair=0x4A3A38, ch=dict(shirt=0x5E6E8E, sleeve=0x6E7E9C, trousers=0x5A443E, bracer=0x5A3626), shaved=0.42, bare=True, pocket=True, seed=8, low=0.36, face=lambda b, c, cv: (shaven(b, cv, 0x6E5A54, 0.26), tired(b, c, 0.75), lines(b, c, [(0.022, 1.5060), (0.040, 1.4995), (0.058, 1.5050)], [0.0004, 0.0014, 0.0004], 0.6)), bare_charts=('bracer',)))


class Ines(Wardrobe):
    """past sixty, a captain between ships; she sits on the quay and judges everybody's knots"""
    PARTS = 'head hair nose_ neck shirt_ slv_ collar lapels skirts arms hands breeches boots sash_ earring'
    FIT_Y = tall(1.520, 1.165, 1.010, 0.548, 1.462); GIRTH = girth(1.02, 0.98, 1.06, 1.08, 0.8); HEAD, CHIN = (1.07, 0.94, 1.0), 1.518; JAW = 0.05
    SKIRT = 0.84; ARM = (0.148, 1.448, 0.268, 0.238, 1.02, 1.04); LEG = (0.092, 0.112, 1.02, 1.06); COLLAR = 0.130; EXTRA = [*HAIRS, *SASH]
    FACE = dict(eye=(0.0385, 1.5265, 0.0255, 0.0165), mouth=(1.4610, 0.0350), brow=0.0310, browW=1.3, iris=(0x3a2410, 0xb8863a), line=0x2a1812, brows=0xB89078, mark='patch')
    CHART = dict(slv=(170, 120), lapel=(80, 120), coat=(560, 220))
    def hair(self):
        self.under(1.05); k = dict(wide=0.34, sharp=1.35, k0=0.42, rows=self.r(7, 11)); self.short(0.036, 0.20, chart='hair2'); L = []
        self.locks([([(s * 58, 32, 1.02), (s * 74, 14, 1.18), (s * 82, -4, 1.22), (s * 86, -14, 1.36), (s * 92, -14, 1.54)], 0.034, 0.5, S) for s, S in ((1, 'hairL'), (-1, 'hairR'))] + [([(a, 30, 1.03), (a + 4, 8, 1.24), (a + 7, -12, 1.24), (a + 10, -20, 1.38)], 0.044, 0.5, 'hairB') for a in (110, 145, 180, -145, -110)], chart='hair2', **k)
        # the red of it, all swept over from the right and up off the brow
        for a, e, w, f in ((-40, 40, 0.036, 0.9), (-20, 46, 0.040, 1.05), (2, 48, 0.040, 1.1), (24, 44, 0.036, 1.0)): L.append(([(a, e, 1.03), (a + 5, e + 14, 1.28), (a + 18, e + 16, 1.46), (a + 38, e + 2, 1.54), (a + 50, e - 14, 1.56 * f ** 0.5), (a + 56, e - 20, 1.76 * f)], w, 0.5, 'hairF'))
        L += [([(-44, 36, 1.03), (-56, 26, 1.20), (-68, 14, 1.25), (-80, 10, 1.44)], 0.028, 0.5, 'hairR')] + [([(a, 50, 1.06), (a + 6, 62, 1.34), (a + 18, 62, 1.48), (a + 36, 44, 1.52), (a + 44, 34, 1.70)], 0.044, 0.5, 'hairT') for a in (-80, -128, 176, 128, 84)] + [([(a, 70, 1.08), (a + 5, 48, 1.32), (a + 9, 26, 1.34), (a + 14, 16, 1.52)], 0.046, 0.5, 'hairT') for a in (120, 160, -160, -118)]
        self.locks(L, **k)
    def nose_(self): self.big_nose(1.0, 0.86)
    def slv_(self): self.long_sleeves(1.06, True, 0.404, 0.010)
    def arms(self): self.bare_arms()
    def earring(self): self.earrings(0.0150, (-1,))


def ines_more(cv, c):
    N, G = 0x2B3350, 0xD9A23A; coat(cv, N, G, 0.066, 0xDDBB7C, swirls=False); b = cv.on('slv'); b.done()
    sleeved(cv, 0xDDBB7C); cv.on('slv').fill(0xDDBB7C).done()
    from folk_paint import cuffs, slv; slv(cv, 0xDDBB7C, {}); cuffs(cv, 0xDDBB7C, {})


wears('ines', dict(skin='fair', hair=0xC8652E, hair2=0xDAD2D4, ch=dict(shirt=0x2B3350, slv=0xDDBB7C, sleeve=0xDDBB7C, collar=0xDDBB7C, lapel=0x2B3350, coat=0x2B3350, trousers=0x6A6468, boot=0x6E4228, belt=0x9E2430, sash=0x9E2430), silk_belt=True, low=0.45, face=lambda b, c, cv: (aged(b, c, 0.75), cheeks(b, c, 0.4), lines(b, c, [(0.046, 1.5010), (0.058, 1.4900), (0.060, 1.4760)], [0.0005, 0.0017, 0.0004], 0.9, 0xB8604A, -1)), more=ines_more, nose_red=0.25))


class Barnaby(Wardrobe):
    """past fifty; finest tavern in Port Barnacle, only tavern in Port Barnacle, same thing"""
    PARTS = 'head big hair whiskers_ bandana neck shirt collar bare_arms hands legs_ stockings shoes waist work'
    FIT_Y = tall(1.490, 1.080, 0.915, 0.495, 1.440); GIRTH = girth(1.42, 1.74, 1.66, 1.44, 1.0); HEAD, CHIN = (1.15, 1.09, 1.03), 1.486; CHEEK = 0.8; BELLY = 0.050; SHOES, LOW = True, 0.40
    ARM = (0.206, 1.420, 0.258, 0.228, 1.80, 1.24); LEG = (0.114, 0.144, 1.40, 1.18); COLLAR = 0.108; EXTRA = [*HAIRS, *RIBBON, ('beard', 'head', V(0, 1.425, 0.070), 'head')]
    FACE = dict(eye=(0.0395, 1.5260, 0.0245, 0.0190), mouth=(1.4600, 0.0420), brow=0.0370, browW=1.7, iris=(0x2c160c, 0x8a5a2c), line=0x2e140c, brows=0x5A3A28, mark='gold')
    LAP = [(0.40, 0.250, 0.180), (0.55, 0.240, 0.176), (0.70, 0.214, 0.166), (0.80, 0.194, 0.152), (0.90, 0.160, 0.128), (0.975, 0.133, 0.107)]
    def big(self): self.big_nose(1.06, 1.24)
    def hair(self): self.short(0.040, 0.16)
    def whiskers_(self): self.whiskers(0.96, 0.036, round_=0.5, grey=30); self.tache(66, -46, 0.014, 26, 1.44)
    def legs_(self): self.gathered(0.250, 1.04, 0.02)
    def stockings(self): self.shins()
    def waist(self): self.strap_belt()
    def work(self): self.apron_(0.985, 0.540, 0.124, 0.170, bib=(1.190, 0.082), straps='crossed', round_=0.25)


def barnaby_more(cv, c):
    b = cv.on('boot'); f = np.maximum(np.abs(np.abs(b.x) - 0.100) / 0.020, np.abs(b.y - 0.076) / 0.016); b.lay(0xE6B03A, (b.z > 0.03) * band(f - 0.9, 0.18)); b.done()
    b = cv.on('tie', chart=True); [cv.on(q).fill(0x6A4028).done() for q in ('bib1', 'bib2')]
    b = cv.on('apron'); x, y = b.x, b.y - 0.720; W, B = 0x8A5A34, 0xF4F0E4      # a mug with a head on it, sewn on the front
    b.lay(W, (np.abs(x) < 0.040) * (np.abs(y) < 0.044) * 1.0); b.lay(W, band(np.hypot((x - 0.046) / 0.9, y) - 0.024, 0.0066) * (x > 0.038)); b.lay(0x5A3820, 0.8 * (np.abs(y) < 0.044) * (np.abs(((x + 0.040) / 0.0160) % 1 - 0.5) > 0.44) * (np.abs(x) < 0.040)); b.lay(0xE0A83A, (np.abs(x) < 0.041) * np.maximum(band(y - 0.028, 0.0036), band(y + 0.032, 0.0036)))
    for x0, y0, q in ((-0.026, 0.050, 0.019), (0.004, 0.056, 0.022), (0.030, 0.049, 0.018), (-0.040, 0.034, 0.010)): d = np.hypot(x - x0, y - y0); b.lay(B, d < q); b.lay(0xB8A68A, 0.6 * band(d - q, 0.0013))
    b.done()


wears('barnaby', dict(skin='fair', hair=0x6A4632, hair2=0xCFC2B6, ch=dict(shirt=0xF0E2C8, sleeve=0xF0E2C8, trousers=0x5A4234, bandana=0x3A5E9A, ribbon=0x3A5E9A, apron=0xEADBBC, boot=0x4A3228, sole=0x3A2A28), dots=0xF0E8D8, stripe_v=0xB43A34, pitch=0.036, placket=False, low=0.30, mud=False, own=dict(hlight=0x9A7A64, htip=0x8E7060, hridge=0xB09480), face=lambda b, c, cv: (cheeks(b, c, 0.9), aged(b, c, 0.45)), more=barnaby_more, nose_red=0.8))


class Quill(Wardrobe):
    """forty-five and offended: every map he draws is wrong by morning"""
    PARTS = 'head hair tail goatee thin spectacles neck shirt_ slv_ collar lapels skirts_ arms hands knee stockings shoes waist kerchief_ sling satchel_'
    FIT_Y = tall(1.600, 1.215, 1.055, 0.572, 1.528); GIRTH = girth(0.94, 0.92, 0.96, 0.98, 0.8); HEAD, CHIN = (1.04, 0.92, 1.0), 1.597; SHOES, LOW = True, 0.40
    ARM = (0.136, 1.514, 0.286, 0.254, 0.86, 1.02); LEG = (0.086, 0.100, 0.90, 1.02); COLLAR = 0.196; EXTRA = [*HAIRS, *SCARF, SACK, ('pony1', 'head', V(0, 1.660, -0.175), 'raw'), ('pony2', 'pony1', V(0, 1.560, -0.195), 'raw')]; RAW = ('pony', 'tie', 'tuft')
    FACE = dict(eye=(0.0385, 1.5270, 0.0245, 0.0180), mouth=(1.4600, 0.0290), brow=0.0340, browW=1.05, iris=(0x14301c, 0x5a9a5a), line=0x3a1a10, brows=0x9A4420)
    CHART = dict(slv=(170, 120), lapel=(80, 120), coat=(540, 210), shirt=(560, 220))
    def hair(self):
        self.under(1.05); L = []
        for s, S in ((1, 'hairL'), (-1, 'hairR')): L += [([(20 + s * 4, 52, 1.04), (20 + s * 26, 48, 1.20), (s * 66 + 6, 32, 1.24), (s * 96, 12, 1.22), (s * 136, -8, 1.20), (s * 168, -20, 1.16)], 0.046, 0.42, 'hairT'), ([(20 + s * 3, 60, 1.05), (20 + s * 40, 64, 1.22), (s * 96, 50, 1.27), (s * 136, 26, 1.24), (s * 172, 0, 1.18)], 0.050, 0.42, 'hairT'), ([(s * 74, 14, 1.02), (s * 98, -4, 1.16), (s * 128, -20, 1.18), (s * 164, -30, 1.14)], 0.040, 0.42, 'hairB')]
        self.locks(L, wide=0.5, sharp=2.4, k0=0.9, rows=self.r(8, 12)); self.locks([([(150, 60, 1.05), (180, 44, 1.26), (180, 14, 1.22), (180, -20, 1.14)], 0.060, 0.42, 'hairT')], wide=0.5, sharp=2.4, k0=0.9)
        self.locks([([(24, 50, 1.03), (8, 42, 1.20), (-14, 30, 1.20), (-26, 16, 1.18)], 0.020, 0.5, 'hairF')])
    def tail(self): self.plait([(0, 1.700, -0.136), (0, 1.660, -0.172), (0, 1.585, -0.190), (0, 1.500, -0.186), (0, 1.420, -0.190)], 0.034, ['head', 'pony1', 'pony2'], tie=False, braid=False); k = rbox(V(0, 1.668, -0.170), (0.026, 0.017, 0.022), rx(30), 2.4, self.r(8, 10), 0.6, 'low'); self.b.grid('tie', k, solid(self.sk, k.P, 'head'), 'ribbon', CLOTH, group=96, v=(0, 0.1)); [self.strip(f'tuft{i}', [V(0, 1.668, -0.182), V(s * 0.040, 1.672 + 0.010 * i, -0.196), V(s * 0.082, 1.640, -0.200)], [0.006, 0.019, 0.004], ['head'], 'ribbon', 97 + i, up=(0, 0.3, -1), v=(0.1 + 0.4 * i, 0.5 + 0.4 * i)) for i, s in enumerate((1, -1))]
    def goatee(self): self.locks([([(a, -46, 0.98), (a, -52, 1.12), (a * 0.7, -58, 1.24), (a * 0.2, -62, 1.50)], w, 0.9, 'jaw') for a, w in ((-13, 0.015), (0, 0.019), (13, 0.015))], name='beard', wide=0.4, sharp=1.4, k0=0.6, rows=self.r(5, 7))
    def thin(self): self.big_nose(1.14, 0.74, 0.003)
    def slv_(self): self.long_sleeves(0.94, True, 0.420, 0.006)
    def skirts_(self): self.skirts()
    SKIRT = 0.42
    def arms(self): self.bare_arms()
    def knee(self): self.trousers([(0.765, 0.0800, 0.090, 0.096), (0.690, 0.0790, 0.084, 0.088), (0.600, 0.0780, 0.082, 0.080), (0.520, 0.0760, 0.080, 0.078), (0.450, 0.0760, 0.080, 0.080), (0.418, 0.0680, 0.070, 0.070), (0.404, 0.0560, 0.058, 0.060)])
    def stockings(self): self.shins()
    def waist(self): self.strap_belt()
    def kerchief_(self): self.kerchief()
    def satchel_(self): self.satchel(1, V(0.166, 0.850, 0.030), rolls=3)


def quill_more(cv, c):
    G, T = 0x3A5A3E, 0xC79A44; coat(cv, G, T, 0.046, 0xEFE4CC, swirls=False)
    sleeved(cv, 0xEFE4CC); cv.on('slv').fill(0xEFE4CC).done(); from folk_paint import cuffs, slv; slv(cv, 0xEFE4CC, {}); cuffs(cv, 0xEFE4CC, {})
    b = cv.on('cuff'); n = cv.noise(b.u * 14, b.v * 5, 2); b.lay(0x2E3A6A, 0.85 * ss(0.70, 0.76, n)); b.done(); b = cv.on('index', 'fingers'); b.lay(0x2E3A6A, 0.55 * ss(0.62, 0.70, cv.noise(b.u * 30, b.v * 20, 1)) * (b.v > 0.8)); b.done()
    b = cv.on('leg'); b.fill(0xEFE4CC); b.lay(0xBCA98C, 0.7 * (np.abs((b.u * 26) % 1 - 0.5) < 0.12)); b.done(); b = cv.on('boot'); f = np.hypot((np.abs(b.x) - 0.100) / 0.022, (b.y - 0.072) / 0.018); b.lay(0xE6B03A, (b.z > 0.02) * band(f - 0.9, 0.16)); b.done()
    b = cv.on('paper', chart=True); b.lay(0x8A6A48, 0.8 * band(b.v - 0.90, 0.05)); b.lay(0xB43A34, 0.9 * band(b.v - 0.35, 0.05)); b.lay(0xFFF6DC, 0.5 * ss(0.4, 0.9, b.n[:, 2])); b.done()


wears('quill', dict(skin='pale', hair=0xB4481E, ch=dict(shirt=0x3A5A3E, slv=0xEFE4CC, sleeve=0xEFE4CC, collar=0xEFE4CC, lapel=0x3A5A3E, coat=0x3A5A3E, trousers=0x4A3428, scarf=0x7F9CCB, ribbon=0x2E2A40, boot=0x4E3226, sole=0x3A2A28), low=0.44, mud=False, plait=0, face=lambda b, c, cv: (cheeks(b, c, 0.35), freckles(b, c, 0.55, 16), lines(b, c, [(0.021, 1.4920), (0.031, 1.4800), (0.0330, 1.4660)], [0.0005, 0.0014, 0.0004], 0.6), lines(b, c, [(0.0045, 1.5510), (0.0065, 1.5620)], [0.0007, 0.0004], 0.6)), more=quill_more, nose_red=0.45))


class Margo(Wardrobe):
    """past seventy; forty years on that bell, and her arms still swing at sunset"""
    PARTS = 'head hair nose_ neck roll shirt slv_ arms hands breeches boots welt waist hat bell rope_'
    FIT_Y = tall(1.390, 1.055, 0.905, 0.490, 1.344); GIRTH = girth(1.26, 1.30, 1.36, 1.32, 0.92); HEAD, CHIN = (1.14, 1.04, 1.0), 1.386; CHEEK = 0.35; BELLY = 0.012
    ARM = (0.172, 1.328, 0.244, 0.214, 1.46, 1.16); LEG = (0.096, 0.118, 1.12, 1.12); COLLAR = 0.0; EXTRA = [*HAIRS, *MANE, SACK]
    FACE = dict(eye=(0.0390, 1.5260, 0.0245, 0.0160), mouth=(1.4600, 0.0370), brow=0.0330, browW=1.6, iris=(0x2a120a, 0x7a4a24), line=0x24120e, brows=0x8A848C)
    def hair(self):
        self.under(1.04); self.mane(1.110, 7, 0.050, 1.14, wave_=0.010, hat=True); k = dict(wide=0.35, sharp=1.3, k0=0.35, rows=self.r(8, 12))
        for s, S in ((1, 'hairL'), (-1, 'hairR')): self.locks([([(s * 26, 42, 1.02), (s * 46, 30, 1.18), (s * 64, 10, 1.24), (s * 72, -14, 1.28), (s * 78, -36, 1.50), (s * 88, -46, 1.80)], 0.040, 0.5, S), ([(s * 66, 26, 1.02), (s * 86, 6, 1.22), (s * 96, -18, 1.34), (s * 96, -40, 1.64), (s * 104, -50, 2.00)], 0.046, 0.5, S), ([(s * 96, 10, 1.02), (s * 112, -12, 1.24), (s * 120, -34, 1.46), (s * 116, -50, 1.86)], 0.046, 0.5, S)], **k)
        self.framed(0.026)
    def nose_(self): self.big_nose(1.0, 1.02)
    def roll(self): from cast import Fitch; Fitch.roll(self)
    def slv_(self): self.long_sleeves(1.04, True, 0.330)
    def shirt(self): self.shirt_()
    def arms(self): self.bare_arms()
    def waist(self): self.strap_belt(); self.buckle()
    def welt(self): self.gown(0.835, 0.86, top=0.985, waves=5); self.LAP = Wardrobe.LAP
    def hat(self): self.tricorn(1.0, 1.30, 1.04)
    def bell(self): from cast import Fitch; o = V(0.226, 1.592, 0.030); C = self.r(8, 12); P = np.array([[o + V(r * math.sin(t), y, r * math.cos(t)) for t in np.arange(C) / C * math.tau] for y, r in ((-0.022, 0.001), (-0.022, 0.0180), (-0.016, 0.0165), (0.000, 0.0110), (0.014, 0.0085), (0.018, 0.001))]); from mesh import Piece; self.b.grid('hat7', Piece(P), solid(self.sk, P, 'head'), 'gold', GOLD, group=126, v=(0.2, 0.6)); del Fitch
    def rope_(self):
        sk, b = self.sk, self.b; o = self.lap(-0.108, 0.960, 0.016); p = tube([o, o + V(-0.012, -0.070, 0.016), o + V(-0.004, -0.150, 0.020), o + V(0.014, -0.110, 0.018), o + V(0.006, -0.010, 0.008)], 0.0095, C=self.r(5, 7), up=(0, 0, 1), R=self.r(9, 15)); b.grid('sack8', p, self.skirt_w(p.P), 'rope', CLOTH, group=178); p = tube([o + V(-0.018, -0.004, 0.006), o + V(-0.024, -0.110, 0.022), o + V(-0.022, -0.180, 0.022), o + V(-0.022, -0.215, 0.022)], [0.0095, 0.0095, 0.0120, 0.0170], C=self.r(5, 7), up=(0, 0, 1), R=self.r(5, 8)); b.grid('sack9', p, self.skirt_w(p.P), 'rope', CLOTH, group=179)


def margo_more(cv, c):
    G = 0x2E5644; hatted(cv, 0x4A3226, 0x7A5638)
    cv.on('dress').fill(G).done(); b = cv.on('neck'); b.lay(G, ss(1.338, 1.330, b.y)); b.done()
    # thick wool: ribs up and down, cables on the front
    b = cv.on('shirt', 'slv', 'dress'); a = np.arctan2(b.x, b.z + 0.006) * 0.13; on = np.isin(cv.names[cv.part[b.m]], ('shirt', 'dress')); q = np.where(on & ((b.u < 0.63) | (b.y < 0.99)), a / 0.0105, b.u * 26) % 1; b.lay(dark(G), 0.60 * ss(0.20, 0.06, np.minimum(q, 1 - q))); b.lay(light(G), 0.35 * band(q - 0.5, 0.16)); b.lay(dark(G), 0.35 * band(((np.where(on, b.y / 0.0085, b.v * 26) + np.abs(q - 0.5) * 1.6) % 1) - 0.5, 0.14))
    for x0 in (-0.050, 0.050): w = 0.010 * np.sin(b.y * 130); F = on * (b.z > 0) * ((b.u < 0.63) | (b.y < 0.99)); [(b.lay(dark(G), F * band(b.x - x0 - g * w - 0.0045, 0.0016)), b.lay(light(G, 1.4), F * band(b.x - x0 - g * w, 0.0034))) for g in (1, -1)]
    b.done(); b = cv.on('roll'); q = (b.u * 40) % 1; b.lay(dark(G), 0.65 * ss(0.22, 0.06, np.minimum(q, 1 - q))); b.lay(light(G), 0.4 * band(q - 0.5, 0.16)); b.done()


wears('margo', dict(skin='brown', hair=0x9A949C, ch=dict(shirt=0x2E5644, slv=0x2E5644, sleeve=0x37664F, rib=0x37664F, trousers=0x4A3C3E, dress=0x2E5644, crown=0x4A3226, brim=0x4A3226, boot=0x6E4228, scalp=0x6E6870), placket=False, low=0.45, mud=False, gown_y=0.835, own=dict(hridge=0xD8D2D6, hlight=0xC2BCC2, htip=0xB4AEB6, hroot=0x5E5862, hdark=0x7A747E), face=lambda b, c, cv: (aged(b, c, 1.0), cheeks(b, c, 0.4)), more=margo_more))
Margo.CHART = dict(rib=(220, 60), slv=(170, 110), shirt=(560, 230))


# ================================================================================================= the stilts, and an island of his own
class Wren(Wardrobe):
    """past eighty, and has she eaten? she has. have you?"""
    PARTS = 'head hair scarf_ nose_ plait_ neck shirt_ collar slv_ bare_arms bangles hands gown shawl_ sandals earrings_'
    GOWN = True; FIT_Y = tall(1.120, 0.835, 0.705, 0.380, 1.076); GIRTH = girth(0.98, 0.96, 0.98, 0.98); HEAD, CHIN = (1.12, 0.97, 1.0), 1.116
    ARM = (0.122, 1.062, 0.198, 0.176, 0.80, 0.94); LEG = (0.080, 0.096, 0.80, 0.98); COLLAR = -0.258; RAW = ('pony', 'tie')
    B = [(0.052, 1.180, -0.088), (0.098, 1.136, -0.052), (0.116, 1.080, 0.030), (0.104, 1.000, 0.116), (0.094, 0.915, 0.140), (0.092, 0.835, 0.146), (0.090, 0.790, 0.146)]
    EXTRA = [*HAIRS, ('pony1', 'chest', V(*B[3]), 'raw'), ('pony2', 'pony1', V(*B[4]), 'raw')]
    FACE = dict(eye=(0.0395, 1.5265, 0.0265, 0.0205), mouth=(1.4605, 0.0420), brow=0.0370, browW=1.15, iris=(0x20100a, 0x5a341c), line=0x20120e, brows=0xD6CED4)
    def hair(self): self.under(1.06); self.locks([([(-16, 44, 1.03), (-34, 36, 1.22), (-56, 20, 1.28), (-72, 2, 1.34), (-86, -8, 1.62)], 0.040, 0.5, 'hairF'), ([(-8, 46, 1.03), (14, 40, 1.24), (38, 26, 1.32), (60, 14, 1.42), (74, 18, 1.70)], 0.046, 0.5, 'hairF'), ([(30, 42, 1.03), (52, 24, 1.23), (70, 2, 1.28), (76, -20, 1.36), (88, -28, 1.58)], 0.040, 0.5, 'hairL'), ([(-50, 36, 1.03), (-72, 14, 1.24), (-84, -10, 1.30), (-88, -30, 1.44), (-100, -34, 1.66)], 0.038, 0.5, 'hairR'), ([(-90, 4, 1.02), (-110, -14, 1.20), (-140, -28, 1.24), (-170, -34, 1.20)], 0.044, 0.5, 'hairB'), ([(92, 4, 1.02), (112, -14, 1.20), (134, -28, 1.24), (150, -38, 1.24)], 0.044, 0.5, 'hairB')])
    def scarf_(self): self.headscarf(40, 0.16, bow=True, bulk=1.11)
    def nose_(self): self.big_nose(0.94, 1.02)
    def plait_(self): self.plait(self.B, 0.029, ['head', 'chest', 'pony1', 'pony2'])
    def slv_(self): self.long_sleeves(1.0, True, 0.360)
    def bangles(self): self.armband(0.418, 0.432, 0.0330, 'gold', 'band', GOLD, v=(0.6, 0.9)); self.armband(0.438, 0.452, 0.0325, 'gold', 'bangle', GOLD, v=(0.6, 0.9), group=18)
    def gown(self): Wardrobe.gown(self, 0.150, 0.80, waves=8)
    def shawl_(self): self.shawl(1.300, 0.900, 1.35)
    def earrings_(self): self.earrings(0.0215)


def wren_print(b, X, Y, y1):
    P = 0xD9A8C0; w = Y - 0.62 - 0.16 * np.sin(X * 5.2); b.lay(0x5E3A86, 1.0 * ss(0.0, -0.02, w)); [b.lay(P, band(w - o_, 0.0036)) for o_ in (0.012, 0.056)]; b.lay(P, band((w - 0.034) - (np.abs((X * 26) % 1 - 0.5) * 2 - 0.5) * 0.026, 0.0046)); q = np.abs((X * 22) % 1 - 0.5) * 2
    for y0 in (0.200, 0.290): b.lay(P, band(Y - y0, 0.0030))
    b.lay(P, band((Y - 0.245) - (q - 0.5) * 0.060, 0.0060)); b.lay(P, 0.95 * (np.hypot((X * 11) % 1 - 0.5, (Y - 0.330) * 11) < 0.16))
    for i in range(9): sprig(b, X, Y, (i / 9 - 0.5) * 1.19 + 0.04, 0.400 + 0.03 * (i % 2), 1.4 + 0.4 * (i % 2), 0.135, P, 1.0, 2)


wears('wren', dict(skin=0xA0683E, hair=0xD2CBD0, ch=dict(shirt=0x9A78B8, sleeve=0xE6D8E4, collar=0xE6D8E4, slv=0x9A78B8, dress=0x7E5AA0, shawl=0xD0708E, bandana=0xD8467C, ribbon=0xD8467C, strap=0xC8A078, sole=0x8A6A4C, scalp=0xA8A0A8), dots=0xF0B8CC, trim_s=0xF4D2C8, print=wren_print, gown_y=0.150, plait=8, own=dict(hroot=0x8E8690, hdark=0xAAA2AA, hlight=0xEEE8EA, htip=0xE0DADE, hridge=0xF6F2F2), face=lambda b, c, cv: (aged(b, c, 1.15), cheeks(b, c, 0.4)), bare_charts=('foot', 'shawl'), nose_red=0.25))


class Teo(Wardrobe):
    """ten; he can hold his breath for a whole minute, watch, you weren't watching"""
    PARTS = 'head curls fringe band_ goggles_ neck vest bare_arms threads hands shorts_ shins bare sash_ shell_ net'
    FIT_Y = tall(1.110, 0.800, 0.675, 0.365, 1.068); GIRTH = girth(0.88, 0.84, 0.86, 0.88, 0.9); HEAD, CHIN = (1.06, 1.02, 1.0), 1.106; BARE_ARMS = True
    ARM = (0.112, 1.054, 0.204, 0.182, 0.78, 0.92); LEG = (0.074, 0.092, 0.78, 0.88); EXTRA = [*HAIRS, ('ribbonA1', 'head', hp(-152, 8, 1.28), 'head'), ('ribbonA2', 'ribbonA1', hp(-152, 8, 1.28) + V(-0.075, -0.015, -0.03), 'head'), ('ribbonB1', 'head', hp(-150, 6, 1.28), 'head'), ('ribbonB2', 'ribbonB1', hp(-150, 6, 1.28) + V(-0.070, -0.050, -0.03), 'head'), *SASH, SACK]
    FACE = dict(eye=(0.0410, 1.5250, 0.0300, 0.0295), mouth=(1.4630, 0.0380), brow=0.0420, browW=1.25, iris=(0x1e0e0a, 0x5a3018), line=0x1c0e0c)
    def curls(self): self.cloud(16, 0.70, n=1.15, w=0.031, skip=lambda a, e: abs(a) < 66 and e < 44)
    def fringe(self): self.locks([([(a, 33, 1.02), (a + 4 * s, 26, 1.19), (a + 9 * s, 17, 1.22), (a + 3 * s, 11, 1.24), (a - 4 * s, 11, 1.32)], 0.019, 0.6, 'hairF') for a, s in ((-48, -1), (-28, 1), (-8, -1), (12, 1), (32, -1), (52, 1))])
    def band_(self): self.headband(37, 1.215, 0.019, 'ribbon', 34); k = hp(-150, 8, 1.24); q = rbox(k, (0.016, 0.015, 0.013), None, 2.4, 8, 0.6, 'low'); self.b.grid('cap1', q, solid(self.sk, q.P, 'head'), 'ribbon', CLOTH, group=72, v=(0, 0.1)); [self.strip(f'cap{2 + i}', [k, k + V(-0.030, dy * 0.3, -0.020), k + V(-0.080, dy * 0.7, -0.034), k + V(-0.130, dy, -0.036)], [0.007, 0.018, 0.024, 0.003], ['head', f'ribbon{n}1', f'ribbon{n}2'], 'ribbon', 73 + i, up=(0.3, 0.6, 0.9), v=(0.12 + 0.44 * i, 0.52 + 0.44 * i)) for i, (dy, n) in enumerate(((-0.020, 'A'), (-0.090, 'B')))]
    def goggles_(self): self.goggles(V(0, 1.662, 0.140), 0.038, 0.0270, -30)
    def threads(self): self.armband(0.436, 0.452, 0.0300, 'sash', v=(0, 0.08))
    def shell_(self): self.necklace((0,), 1.7, 0.095)
    def net(self):
        sk, b = self.sk, self.b; o = V(0.150, 0.860, 0.052); W = lambda P: solid(sk, P, 'pouch') * 0.7 + solid(sk, P, 'hips') * 0.3; p = rbox(o, (0.030, 0.052, 0.036), rz(4), 2.2, self.r(9, 13), 0.7, None); b.grid('sack0', p, W(p.P), 'net', CLOTH, group=175); p = tube([o + V(0, 0.046, 0), o + V(-0.012, 0.100, 0.006)], [0.012, 0.007], C=6, up=(0, 0, 1)); b.grid('sack1', p, W(p.P), 'rope', CLOTH, group=176)


def teo_more(cv, c):
    b = cv.on('net', chart=True); u, v = b.u * 9, b.v * 7; d = np.minimum(np.abs((u + v) % 1 - 0.5), np.abs((u - v) % 1 - 0.5)); b.lay(0xF6EAD0, ss(0.56, 0.66, cv.noise(b.u * 7, b.v * 5, 1))); b.lay(0xE8A08A, ss(0.60, 0.68, cv.noise(b.u * 8 + 3, b.v * 6, 2))); b.lay(0xD8B47A, ss(0.12, 0.07, d)); b.done()
    b = cv.on('shorts'); y = b.y; T = 0xE4DAB8; b.lay(T, band(y - 0.640 - 0.012 * np.sin(np.arctan2(np.abs(b.x) - 0.095, b.z) * 6), 0.0040)); b.lay(T, band(y - 0.618, 0.0026)); b.done()
    b = cv.on('hat8'); b.done()
Teo.CHART = dict(net=(150, 130), shorts=(380, 230))


wears('teo', dict(skin='deep', hair=0x2A1C1A, ch=dict(shirt=0xF0E6D0, sleeve=0xE4D6BA, tails=0xF0E6D0, shorts=0x2C6A74, ribbon=0x4A9AD0, belt=0xE2782C, sash=0xE2782C, gold=0xB87A40, net=0x8A6A48, scalp=0x1E1412), silk_belt=True, bare=True, placket=False, own=dict(hridge=0x5E443C, hlight=0x46322C, htip=0x36241F), face=lambda b, c, cv: (cheeks(b, c, 0.4), freckles(b, c, 0.7, 14)), more=teo_more, bare_charts=('foot', 'net')))


class Hollis(Wardrobe):
    """forty-odd, mournful and content: a good net is mostly holes"""
    PARTS = 'head hair headscarf nose_ droop neck shirt collar bare_arms hands gathered_ stockings clogs waist work net'
    FIT_Y = tall(1.450, 1.080, 0.925, 0.500, 1.400); GIRTH = girth(1.10, 1.16, 1.12, 1.06, 1.0); HEAD, CHIN = (1.09, 0.98, 1.0), 1.447; CHEEK = 0.35; BELLY = 0.020; SHOES, LOW = True, 0.40
    ARM = (0.146, 1.386, 0.254, 0.226, 1.14, 1.08); LEG = (0.096, 0.114, 1.08, 1.08); COLLAR = 0.068; EXTRA = [*HAIRS, *RIBBON]
    FACE = dict(eye=(0.0390, 1.5260, 0.0255, 0.0170), mouth=(1.4590, 0.0310), brow=0.0350, browW=1.45, iris=(0x2c1a10, 0x7a5a3a), line=0x2e1a12, brows=0x5E4A3E)
    def hair(self):
        self.short(0.036, 0.10)
        self.locks([([(20, 42, 1.04), (8, 34, 1.20), (-10, 24, 1.19), (-22, 14, 1.18)], 0.026, 0.5, 'hairF'), ([(-16, 42, 1.04), (-34, 32, 1.19), (-50, 18, 1.20), (-60, 4, 1.24)], 0.028, 0.5, 'hairF')], chart='hair2'); self.locks([([(30, 42, 1.04), (46, 32, 1.20), (60, 16, 1.23), (70, 12, 1.40)], 0.028, 0.5, 'hairF')])
    def headscarf(self): Wardrobe.headscarf(self, 35)
    def gathered_(self): self.trousers([(0.765, 0.0830, 0.093, 0.098), (0.690, 0.0860, 0.090, 0.092), (0.600, 0.0850, 0.089, 0.088), (0.480, 0.0830, 0.088, 0.088), (0.330, 0.0850, 0.090, 0.090), (0.262, 0.0820, 0.086, 0.086), (0.250, 0.0740, 0.076, 0.076)]); self.hems([(0.226, 0.0700), (0.225, 0.0850), (0.232, 0.0890), (0.262, 0.0895), (0.276, 0.0860), (0.274, 0.0740)])
    def stockings(self): self.shins()
    def nose_(self): self.big_nose(1.10, 1.02, 0.002)
    def droop(self): self.tache(46, -66, 0.021, 0, 1.24)
    def waist(self): self.strap_belt()
    def work(self): self.apron_(0.985, 0.520, 0.120, 0.160, bib=(1.180, 0.080), straps='crossed')
    def net(self):
        """a length of net over one shoulder, two corks on it"""
        P, O = self.sling_line(1, 0.985, 1.306, 0.012); a = np.arange(len(P)) / len(P) * math.tau; self.round('sling', P, O, 0.040 + 0.010 * np.sin(a * 5), 0.006, 'net', 170)
        for i, (d, y) in enumerate(((-14, 1.150), (28, 1.055))): from hero_sculpt import torso_r; q = torso_r(math.radians(d), y, 0.024); p = rbox(q, (0.0180, 0.0240, 0.0160), rz(-35), 2.2, self.r(8, 11), 0.6, 'low'); self.b.grid(f'sling{1 + i}', p, solid(self.sk, p.P, 'chest'), 'wood', CLOTH, group=171 + i)


def netting(cv, col=0xC2A878, hole=None):
    b = cv.on('net', chart=True); u, v = b.u * 34, b.v * 3; d = np.minimum(np.abs((u + v) % 1 - 0.5), np.abs((u - v) % 1 - 0.5)); hole is not None and b.fill(hole); b.lay(col, ss(0.12, 0.075, d)); b.lay(col, np.maximum(ss(0.08, 0.03, b.v), ss(0.92, 0.97, b.v))); b.done()
Hollis.CHART = dict(net=(420, 70))


wears('hollis', dict(skin='fair', hair=0x6E5A4C, hair2=0xB4A89E, ch=dict(shirt=0x4E7272, trousers=0x6A4238, sleeve=0xCDBFA2, bandana=0xD8762E, ribbon=0xD8762E, apron=0xCDB78E, boot=0xB98850, sole=0x8A6038, net=0x4A5A5C, wood=0xD08A4A), stitch=0xB98850, low=0.20, face=lambda b, c, cv: (aged(b, c, 0.55), cheeks(b, c, 0.4), tired(b, c, 0.45)), more=lambda cv, c: netting(cv, 0xD6BE90, 0x3E5254), bare_charts=('net',)))


class Gus(Wardrobe):
    """past sixty, alone on an island with a crab; the crab says hello"""
    PARTS = 'head sides whiskers_ tache_ nose_ hat neck vest fray bare_arms hands tails shorts_ shins bare ropebelt sash_ends gerald'
    FIT_Y = tall(1.400, 1.060, 0.905, 0.490, 1.340); GIRTH = girth(0.92, 0.90, 0.92, 0.96, 0.9); HEAD, CHIN = (1.08, 0.98, 1.0), 1.396; BARE_ARMS = True
    ARM = (0.134, 1.326, 0.258, 0.232, 0.86, 1.12); LEG = (0.082, 0.106, 0.80, 1.10); EXTRA = [*HAIRS, ('beard', 'head', V(0, 1.425, 0.070), 'head'), *SASH]
    FACE = dict(eye=(0.0400, 1.5265, 0.0265, 0.0265), mouth=(1.4590, 0.0380), brow=0.0400, browW=1.8, iris=(0x3a2410, 0xb07a34), line=0x2e1a12, brows=0xF0EAE0)
    def sides(self):
        for s, S in ((1, 'hairL'), (-1, 'hairR')): self.locks([([(s * a, 12, 0.99), (s * (a + 4), -4, 1.17), (s * (a + 8), -18, 1.32), (s * (a + 14), -22, 1.62)], 0.032, 0.5, S) for a in (74, 94, 116, 140)])
        self.locks([([(a, 2, 0.99), (a, -14, 1.17), (a + 4, -30, 1.28), (a + 8, -36, 1.48)], 0.036, 0.5, 'hairB') for a in (164, -176, -156)])
    def whiskers_(self): self.whiskers(2.0, 0.048, round_=0.45)
    def tache_(self): self.tache(48, -56, 0.024, 8, 1.40)
    def nose_(self): self.big_nose(1.04, 1.12)
    def hat(self): self.straw(0.250, 5, V(0, 1.604, -0.012), 0.86, 0, 0.018, 5, rag=0.13)
    def sash_ends(self): from pirates import Deckhand; self.strip('sashA', [(-0.084, 0.960, 0.104), (-0.090, 0.900, 0.128), (-0.094, 0.830, 0.136), (-0.092, 0.770, 0.136)], [0.012, 0.0115, 0.0115, 0.0190], ['ropeA1', 'ropeA2'], 'rope', 53, up=(-0.5, 0, 1), th=0.010); del Deckhand
    def gerald(self):
        """Gerald, on the brim"""
        sk, b = self.sk, self.b; o = V(0.128, 1.640, 0.108); M = ry(40) @ rx(-10); W = lambda P: solid(sk, P, 'head'); p = rbox(o, (0.036, 0.018, 0.026), M, 2.3, self.r(9, 14), 0.7, None if self.hi else 'low'); b.grid('hat20', p, W(p.P), 'crab', CLOTH, group=190, v=(0, 0.6)); g = 191
        for s in (1, -1):
            for i, (dz, l) in enumerate(((-0.006, 1.0), (0.010, 0.9))): a = o + M @ V(s * 0.030, -0.004, dz); t = tube([a, a + M @ V(s * 0.018, 0.010, dz * 0.4) * l, a + M @ V(s * 0.032, -0.014, dz) * l], [0.0048, 0.0042, 0.0010], C=4, up=(0, 0, 1)); b.grid(f'hat{g - 170}', t, W(t.P), 'crab', CLOTH, group=g, v=(0.62, 0.72)); g += 1
            a = o + M @ V(s * 0.024, 0.004, 0.024); e = a + M @ V(s * 0.020, 0.010, 0.016); t = tube([a, e], [0.0056, 0.0060], C=5, up=(0, 1, 0)); b.grid(f'hat{g - 170}', t, W(t.P), 'crab', CLOTH, group=g, v=(0.62, 0.72)); g += 1; c = rbox(e + M @ V(0, 0.006, 0.008), (0.0130, 0.0150, 0.0090), M @ rz(s * 20), 2.2, self.r(6, 9), 0.6, 'low'); b.grid(f'hat{g - 170}', c, W(c.P), 'crab', CLOTH, group=g, v=(0.74, 1.0)); g += 1
            a = o + M @ V(s * 0.011, 0.014, 0.018); c = tube([a, a + V(0, 0.018, 0), a + V(0, 0.026, 0)], [0.0024, 0.0030, 0.0055], C=5, up=(0, 0, 1)); b.grid(f'hat{g - 170}', c, W(c.P), 'gold', CLOTH, group=g, v=(0.9, 1.0), u=(0, 0.1)); g += 1


def gus_more(cv, c):
    b = cv.on('crab', chart=True); b.lay(0xF6A060, 0.7 * ss(0.2, 0.9, b.n[:, 1])); b.lay(0xB23A16, 0.6 * ss(0.56, 0.66, b.noise(60, 1))); b.lay(0xF8D8A8, 0.7 * ss(0.0, -0.8, b.n[:, 1])); b.done(); b = cv.on('gold', chart=True); b.fill(0x1A1418); b.done()
    b = cv.on('straw', chart=True); b.lay(0xA8583A, 0.85 * (np.abs(b.u - 0.62) < 0.05) * (np.abs(b.v - 0.56) < 0.06)); b.done(); b = cv.on('arm', 'leg'); n = b.noise(60, 2); b.lay(c['deep'], 0.35 * ss(0.60, 0.68, n)); b.done()
Gus.CHART = dict(crab=(110, 80), hair=(320, 220), shorts=(380, 230))


wears('gus', dict(skin=0xDE9468, hair=0xE6DED4, ch=dict(shirt=0xE8D8B4, sleeve=0xE8D8B4, tails=0xE8D8B4, shorts=0x6A4430, belt=0x7E9A44, sash=0x7E9A44, rope=0x7E9A44, crab=0xE4602C, ribbon=0x9A6A3C, straw=0xD8AC62), bare=True, placket=False, patches=((0.100, 0.660, 0xB88A4E), (-0.098, 0.700, 0x5E6E86)), own=dict(hroot=0xAEA09A, hdark=0xC6BAB0, hlight=0xF6F2EA, htip=0xEEE8DE, hridge=0xFFFCF4), face=lambda b, c, cv: (aged(b, c, 1.1), cheeks(b, c, 0.7)), more=gus_more, nose_red=0.7, bare_charts=('foot', 'crab')))


CAST.update(juno=Juno, odessa=Odessa, tully=Tully, marisol=Marisol, rook=Rook, ines=Ines, barnaby=Barnaby, quill=Quill, margo=Margo, wren=Wren, teo=Teo, hollis=Hollis, gus=Gus)
