"""residents.py: the nine who live in the new land (V3, lane hero): dorrit, caskie, clover, hob, sela, minnow, osk, tansy, pell.

Who they are: docs/v3/handover/homes.md. No pictures: each starts from the frame of somebody painted (villagers.py,
sailors.py) and changes what a neighbour would tell them apart by: hair, what is on the head, the cut, the face, the colours.
"""
import numpy as np

from cast import CAST
from folk_paint import aged, cheeks, dark, freckles, light, lines, shaven, tired, wears
from hero_paint import band
from mesh import V, ss
from sailors import Kaia, Marlo, Sailor, Wim
from villagers import Barnaby, Juno, Marisol, Teo, girth, tall
from wardrobe import HAIRS, RIBBON, SACK, Wardrobe


class Dorrit(Marisol):
    """a brisk fifty; the laundry hears everything, and names no names"""
    PARTS = 'head knot cloth neck shirt_ puffs_ bare_arms hands gown apr shins clogs'
    FIT_Y = tall(1.420, 1.065, 0.910, 0.485, 1.366); GIRTH = girth(1.10, 1.06, 1.14, 1.12, 0.95); HEAD, CHIN = (1.11, 0.98, 1.0), 1.417; ARM = (0.140, 1.348, 0.250, 0.218, 1.20, 1.04); CHEEK = 0.2; BUST = 0.022
    EXTRA = [*HAIRS, *RIBBON]; FACE = dict(eye=(0.0392, 1.5265, 0.0265, 0.0185), mouth=(1.4615, 0.0340), brow=0.0370, browW=1.1, iris=(0x1c3a4a, 0x6aa0b8), line=0x2a1812, brows=0x7A4A32)
    def knot(self): Sailor.bun(self, V(0, 1.700, -0.104), 0.046)
    def cloth(self): self.headband(34, 1.17, 0.026, 'bandana')


class Caskie(Wardrobe):
    """old, slow and smoky; solemn about cats"""
    PARTS = 'head stubble nose_ beard_ neck vest bare_arms wraps hands slacks boots waist work'
    FIT_Y = tall(1.480, 1.110, 0.955, 0.520, 1.410); GIRTH = girth(1.04, 1.06, 1.02, 1.04, 0.9); HEAD, CHIN = (1.09, 0.97, 1.0), 1.477; BARE_ARMS = True
    ARM = (0.146, 1.392, 0.264, 0.234, 0.98, 1.14); LEG = (0.092, 0.114, 0.98, 1.08); EXTRA = [('beard', 'head', V(0, 1.425, 0.070), 'head')]
    FACE = dict(eye=(0.0388, 1.5262, 0.0240, 0.0145), mouth=(1.4600, 0.0340), brow=0.0330, browW=1.7, iris=(0x2a1c14, 0x8a6a4a), line=0x24140e, brows=0xA8A0A0)
    def nose_(self): self.big_nose(1.10, 1.06)
    def beard_(self): self.whiskers(0.80, 0.032, round_=0.2); self.tache(46, -54, 0.013, 0, 1.30)
    def wraps(self): self.armband(0.340, 0.455, 0.0330, 'bracer')
    def waist(self): self.strap_belt()
    def work(self): self.apron_(0.985, 0.500, 0.124, 0.160, bib=(1.180, 0.076), straps='crossed')


class Clover(Sailor):
    """young, dignified about biscuits, and always yawning"""
    PARTS = 'head hair neck shirt_ slv_ bare_arms hands smock apr shins clogs'
    GOWN = SHOES = True; LOW = 0.15; FIT_Y = tall(1.470, 1.120, 0.965, 0.520, 1.412); GIRTH = girth(1.04, 0.94, 0.98, 0.98, 0.95); HEAD, CHIN = (1.11, 0.98, 1.0), 1.467; BUST = 0.018; CHEEK = 0.3
    ARM = (0.132, 1.394, 0.258, 0.226, 0.96, 0.96); LEG = (0.088, 0.104, 0.96, 1.0); EXTRA = [*HAIRS]
    FACE = dict(eye=(0.0400, 1.5262, 0.0295, 0.0165), mouth=(1.4630, 0.0310), brow=0.0400, iris=(0x3a200c, 0xb07a3a), line=0x2a140c, brows=0xA8703A); CHART = dict(dress=(620, 250))
    def hair(self): self.bun(V(0.052, 1.716, -0.060), 0.050); p = V(-0.052, 1.716, -0.060); from mesh import solid; from hero_sculpt import HAIR, rbox; q = rbox(p, (0.050, 0.046, 0.043), None, 2.1, self.r(9, 14), 0.8, None if self.hi else 'low'); self.b.grid('bun1', q, solid(self.sk, q.P, 'head'), 'hair', HAIR, group=93); self.framed(0.018)
    def slv_(self): self.long_sleeves(1.06, True, 0.330, 0.010)
    def smock(self): self.gown(0.330, 0.94, waves=8)
    def apr(self): self.apron_(0.985, 0.470, 0.122, 0.170, bib=(1.190, 0.080), straps='neck', round_=0.4)


class Hob(Wim):
    """forty, flat and tired; soft underneath, and he will not have it said"""
    PARTS = 'head hair beard_ bandana neck shirt collar bare_arms wraps hands slacks boots waist'
    FIT_Y = tall(1.560, 1.160, 1.000, 0.542, 1.496); GIRTH = girth(1.16, 1.18, 1.26, 1.28, 0.9); HEAD, CHIN = (1.09, 1.02, 1.01), 1.557; JAW = 0.16; ARM = (0.180, 1.478, 0.280, 0.248, 1.44, 1.28); LEG = (0.102, 0.128, 1.18, 1.16); COLLAR = 0.160
    EXTRA = [*HAIRS, *RIBBON, ('beard', 'head', V(0, 1.425, 0.070), 'head')]; FACE = dict(eye=(0.0390, 1.5262, 0.0245, 0.0140), mouth=(1.4600, 0.0360), brow=0.0310, browW=1.7, iris=(0x20140e, 0x6a5040), line=0x1e100c, brows=0x2E2220)
    def hair(self): self.short(0.036, 0.06)
    def beard_(self): self.whiskers(0.62, 0.036, round_=0.5); self.tache(50, -50, 0.013, end=1.26)
    def shirt(self): Wardrobe.shirt(self)


class Sela(Kaia):
    """thirty-five, dry, and in no hurry about anything"""
    PARTS = 'head hair neck vest collar bare_arms hands gown_ apr shins sandals necklace_'
    GOWN = True; FIT_Y = tall(1.510, 1.150, 0.990, 0.535, 1.452); HEAD, CHIN = (1.08, 0.95, 1.0), 1.507; ARM = (0.134, 1.432, 0.268, 0.238, 0.98, 1.02); LEG = (0.090, 0.106, 0.96, 1.0); COLLAR = 0.112
    EXTRA = [*HAIRS, ('pony1', 'head', V(0.090, 1.440, -0.060), 'head'), ('pony2', 'pony1', V(0.120, 1.300, 0.040), 'head')]
    FACE = dict(eye=(0.0390, 1.5265, 0.0275, 0.0165), mouth=(1.4610, 0.0310), brow=0.0350, browW=1.1, iris=(0x1c2a1a, 0x7a9a5a), line=0x140c10, brows=0x3A2624)
    def hair(self):
        Sailor.bun(self, V(0, 1.560, -0.140), 0.034); self.framed(0.020); self.plait([(0.010, 1.560, -0.150), (0.070, 1.480, -0.130), (0.112, 1.390, -0.050), (0.118, 1.300, 0.050), (0.112, 1.200, 0.100), (0.108, 1.120, 0.112)], 0.032, ['head', 'pony1', 'pony2'], tie=False)
    def gown_(self): self.gown(0.250, 0.90, waves=8)
    def apr(self): self.apron_(0.985, 0.560, 0.120, 0.150)
    def necklace_(self): self.necklace((-22, 0, 22), 1.1, 0.060)


class Minnow(Teo):
    """eight, matter of fact; whispers after dark, on account of the crabs"""
    def crown(self): self.short(0.034, 0.24)
    PARTS = ' '.join(['crown' if p == 'hair' else p for p in Teo.PARTS.split() if p not in ('curls', 'cloud_')] + ['brimmed'])
    def brimmed(self): self.under(1.0); self.straw(0.226, 16, V(0, 1.604, -0.024), 0.9, 12, rag=0.10, seed=5)
    FACE = dict(Teo.FACE, iris=(0x2a3a4a, 0x7ab0d0), brows=0x7A4A28)


class Osk(Barnaby):
    """fifty and booming, until it is a secret"""
    PARTS = 'head stubble big tache_ neck shirt collar bare_arms hands legs_ boots waist work'
    SHOES, LOW = False, 1.0; FIT_Y = tall(1.610, 1.180, 1.005, 0.545, 1.550); HEAD, CHIN = (1.13, 1.07, 1.03), 1.606; ARM = (0.206, 1.530, 0.284, 0.252, 1.80, 1.26); LEG = (0.114, 0.144, 1.36, 1.18); CHART = dict(apron=(290, 240))
    FACE = dict(eye=(0.0395, 1.5260, 0.0250, 0.0185), mouth=(1.4600, 0.0420), brow=0.0370, browW=1.8, iris=(0x142a3a, 0x5a8aa8), line=0x24120e, brows=0x2E2420)
    def tache_(self): self.tache(72, -46, 0.014, 24, 1.52, lift=4)
    def work(self): self.apron_(0.985, 0.460, 0.124, 0.178, bib=(1.190, 0.086), straps='crossed')


class Tansy(Juno):
    """forty-odd, cheerful, and proud of every plank"""
    PARTS = 'head hair cloth neck shirt collar arms hands slacks boots waist sling satchel_'
    SHOES, LOW = False, 1.0; FIT_Y = tall(1.480, 1.130, 0.970, 0.522, 1.424); GIRTH = girth(1.10, 1.02, 1.06, 1.06, 0.95); HEAD, CHIN = (1.10, 0.99, 1.0), 1.477; ARM = (0.140, 1.406, 0.256, 0.226, 1.14, 1.06); LEG = (0.094, 0.112, 1.06, 1.06)
    FACE = dict(eye=(0.0400, 1.5265, 0.0275, 0.0215), mouth=(1.4630, 0.0400), brow=0.0385, browW=1.15, iris=(0x20301a, 0x7a9a4a), line=0x2a140c, brows=0x9A5A2A)
    def hair(self): self.short(0.040, 0.34, -4); self.framed(0.026)
    def cloth(self): self.headscarf(36, tails=False, bow=True)
    def satchel_(self): self.satchel(1, V(0.172, 0.860, 0.030))
    def arms(self): self.bare_arms()
    def waist(self): self.strap_belt(); self.buckle()


class Pell(Marlo):
    """twenty-two and wistful; the wind has had four of his hats"""
    PARTS = 'head hair neck shirt_ collar slv_ arms hands slacks boots waist braces_'
    FIT_Y = tall(1.590, 1.205, 1.045, 0.566, 1.526); GIRTH = girth(0.92, 0.86, 0.90, 0.94, 0.8); HEAD, CHIN = (1.06, 0.93, 1.0), 1.587; ARM = (0.134, 1.508, 0.286, 0.256, 0.84, 1.0); LEG = (0.086, 0.102, 0.88, 1.02); COLLAR = 0.180; EXTRA = [*HAIRS]
    FACE = dict(eye=(0.0395, 1.5262, 0.0285, 0.0195), mouth=(1.4620, 0.0290), brow=0.0400, browW=0.9, iris=(0x2a2a3a, 0x8a8ab0), line=0x24160e, brows=0x6A5030)
    def hair(self): self.tousle(0.034, 0.3, -1)
    def waist(self): self.strap_belt()
    def braces_(self): self.sling(1, 0.0110, chart='strap'); self.sling(-1, 0.0110, chart='strap', group=171, name='slinh')


def checked(col, *parts):
    """a woven check, light over dark"""
    def more(cv, c):
        b = cv.on(*parts); x = np.arctan2(b.x, b.z) * 0.14; q = np.abs((x / 0.032) % 1 - 0.5) < 0.14; r = np.abs((b.y / 0.032) % 1 - 0.5) < 0.14; b.lay(light(col), 0.40 * q); b.lay(light(col), 0.40 * r); b.done()
    return more


def smutched(col, *parts):
    """what the work leaves on you"""
    def more(cv, c): b = cv.on(*parts); b.lay(col, 0.65 * ss(0.58, 0.68, b.noise(14, 3))); b.done()
    return more


def hemmed(y, col):
    def more(cv, c): b = cv.on('dress'); b.lay(col, (b.v < 0.94) * np.maximum(band(b.y - y - 0.020, 0.0060), band(b.y - y - 0.040, 0.0025))); b.lay(dark(col), 0.4 * (b.v < 0.94) * band(b.y - y - 0.012, 0.0015)); b.done()
    return more


wears('dorrit', dict(skin='fair', hair=0x8A5238, ch=dict(shirt=0x7FA6C8, slv=0x7FA6C8, dress=0x4A6C92, apron=0xF2ECE0, tie=0xF2ECE0, bandana=0xF2ECE0, ribbon=0xF2ECE0, boot=0x8A6648, boottop=0xB28661, sole=0x5A4030), trim=0xF2ECE0, gown_y=0.215, placket=False, seed=8, more=hemmed(0.215, 0xF2ECE0), nose_red=0.4, face=lambda b, c, cv: (aged(b, c, 0.45), cheeks(b, c, 0.8))))
wears('caskie', dict(skin='sun', hair=0x9A9290, ch=dict(shirt=0x7A5E48, trousers=0x3E3634, apron=0x3A2E2A, tie=0x2E2422, bracer=0x8A7A62, belt=0x4A342A, boot=0x3A2C26, boottop=0x503F38), shaved=0.20, bare=True, placket=False, apron_leather=True, low=0.42, bare_charts=('bracer',), more=smutched(0x1E1818, 'arm', 'hand', 'apron'), nose_red=0.4, face=lambda b, c, cv: (aged(b, c, 1.0), tired(b, c, 0.4))))
wears('clover', dict(skin='pale', hair=0xC88A48, ch=dict(shirt=0xF6EEDC, slv=0xF6EEDC, sleeve=0xF6EEDC, dress=0x9AB06A, apron=0xFFF8EC, tie=0xFFF8EC, boot=0xA87848, boottop=0xD69C61, sole=0x7A5434), trim=0xF6EEDC, gown_y=0.330, placket=False, seed=12, more=hemmed(0.330, 0xF6EEDC), face=lambda b, c, cv: (cheeks(b, c, 0.75), freckles(b, c, 0.4), tired(b, c, 0.65))))
wears('hob', dict(skin='tan', hair=0x342624, ch=dict(shirt=0x8A8272, sleeve=0x8A8272, collar=0x8A8272, trousers=0x3E4654, bandana=0x4A6A7A, ribbon=0x4A6A7A, bracer=0x5A4232, belt=0x4A3428, boot=0x4A382E, boottop=0x644E42), low=0.40, seed=21, bare_charts=('bracer',), more=smutched(0x4A3A32, 'trousers', 'shirt'), face=lambda b, c, cv: (tired(b, c, 0.8), lines(b, c, [(0.022, 1.4940), (0.034, 1.4840), (0.0390, 1.4660)], [0.0006, 0.0016, 0.0005], 0.6))))
wears('sela', dict(skin='deep', hair=0x3A2624, ch=dict(shirt=0xC8703E, sleeve=0xC8703E, collar=0xC8703E, dress=0x8E4A30, apron=0xD8C2A0, tie=0xD8C2A0, shell=0xE8D4B0, boot=0x7A4C30, boottop=0x9E6644, foot=0x9A6240), trim=0xF0C890, gown_y=0.250, bare=True, placket=False, plait=9, seed=14, more=hemmed(0.250, 0xF0C890), face=lambda b, c, cv: cheeks(b, c, 0.3)))
wears('minnow', dict(skin='tan', hair=0x9A6236, ch=dict(shirt=0xF0D8A0, sleeve=0xF0D8A0, tails=0xF0D8A0, shorts=0x7A5A3A, ribbon=0xD8643A, belt=0x5E8A7A, sash=0x5E8A7A, gold=0xB87A40, net=0x6A7A6A, straw=0xE0C080, scalp=0x6A4024), silk_belt=True, bare=True, placket=False, face=lambda b, c, cv: (cheeks(b, c, 0.7), freckles(b, c, 1.0, 20)), bare_charts=('foot', 'net')))
wears('osk', dict(skin='fair', hair=0x3A2C28, ch=dict(shirt=0xE8E4D8, sleeve=0xE8E4D8, collar=0xE8E4D8, trousers=0x3A4656, apron=0x5E88A0, tie=0x5E88A0, belt=0x4A3428, boot=0x33302E, boottop=0x484442), shaved=0.04, stripe_v=0x3A6A9A, pitch=0.036, placket=False, low=0.36, more=checked(0x5E88A0, 'apron'), nose_red=0.8, face=lambda b, c, cv: (cheeks(b, c, 0.8), aged(b, c, 0.35), shaven(b, cv, 0x6A564E, 0.30))))
wears('tansy', dict(skin='brown', hair=0xB0642E, ch=dict(shirt=0xE8C04A, sleeve=0xE8C04A, collar=0xE8C04A, trousers=0x56704A, bandana=0x4A8A8A, ribbon=0x4A8A8A, belt=0x6A4430, sash=0x6A4430, strap=0x6A4430, sack=0x9A7048, boot=0x6A4632, boottop=0x8B5F47), low=0.38, seed=27, dots=0xF4ECD8, face=lambda b, c, cv: (cheeks(b, c, 0.6), aged(b, c, 0.3), freckles(b, c, 0.4))))
wears('pell', dict(skin='pale', hair=0x8A6A44, ch=dict(shirt=0xD8D4E0, slv=0xD8D4E0, sleeve=0xD8D4E0, collar=0xD8D4E0, trousers=0x5A5672, strap=0x6A4A3A, belt=0x6A4A3A, boot=0x54423C, boottop=0x705A53), low=0.36, seed=29, face=lambda b, c, cv: (cheeks(b, c, 0.45), tired(b, c, 0.35))))
CAST.update(dorrit=Dorrit, caskie=Caskie, clover=Clover, hob=Hob, sela=Sela, minnow=Minnow, osk=Osk, tansy=Tansy, pell=Pell)
del SACK
