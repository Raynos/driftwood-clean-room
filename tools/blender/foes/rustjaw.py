"""rustjaw.py: Bosun Rustjaw, Keeper of the Marigold: a hermit crab in a dead ship's bell. Bronze gone green, the ship's flower
still on it; an iron trap for a lower jaw; a great claw plated like a hull; the anchor chain wound round the other arm.
When he shuts himself in, the bell comes down over him and the claw is the door."""
import numpy as np

import crabs as C
from kit import ss, unit, fin, line, crom, crack_at, cracks
from sdf import A, F, ball, limb, melt, carve, rot, cavity

TILT = 50; R0, H0 = 1.04, 1.52; C1 = A(0, 1.02, -0.62); C2 = A(0, 0.78, 0.0)              # worn: tipped back; shut: over him
_R = rot(TILT); PIV = np.linalg.lstsq((np.eye(3) - _R)[1:, 1:], (C2 - _R @ C1)[1:], rcond=None)[0]; PIV = A(0, *PIV); BM = rot(-TILT)
Yp = np.array([0, 0.06, 0.18, 0.45, 0.80, 1.12, 1.34, 1.47, 1.53]) / 1.53; Rp = np.array([1.04, 1.045, 0.95, 0.83, 0.76, 0.70, 0.56, 0.32, 0.02])


def prof(y): return np.interp(np.clip(y / H0, 0, 1), Yp, Rp)


def tobell(P, S): return (P / S - C1) @ BM


def bell(S):
    def f(P):
        q = tobell(P, S); r = np.hypot(q[:, 0], q[:, 2]); y = q[:, 1]; a = np.arctan2(q[:, 0], q[:, 2]); band = 0.028 * (np.exp(-((y - 0.10) / 0.05) ** 2) + np.exp(-((y - 0.95) / 0.03) ** 2) + np.exp(-((y - 1.05) / 0.03) ** 2)); chip = 0.20 * np.exp(-((a - 0.75) / 0.16) ** 2) + 0.12 * np.exp(-((a + 1.9) / 0.12) ** 2)
        return S * 0.78 * np.maximum(np.maximum(np.maximum(r - prof(y) - 0.045 - band, y - H0), chip - y), np.minimum(prof(y) - 0.115 - r, 0.98 - y))
    c = (C1 + BM @ A(0, H0 / 2, 0)) * S; g = F(f, c - 1.45 * S, c + 1.45 * S); t = lambda P: (lambda q: S * (np.hypot(np.hypot(q[:, 0], q[:, 1] - H0 - 0.13) - 0.15, q[:, 2]) - 0.055))(tobell(P, S)); return melt(0.04 * S, g, F(t, g.lo, g.hi))


def knobs(S):
    """barnacles on the bell (he throws these)"""
    r = np.random.default_rng(11); fs = []
    for a0, y0, k in ((-0.9, 0.62, 5), (1.1, 0.40, 4), (2.5, 0.8, 5), (-2.4, 0.45, 4), (0.15, 1.20, 3)):
        for _ in range(k): a, y = a0 + r.normal(0, 0.22), y0 + r.normal(0, 0.12); w = r.uniform(0.07, 0.12); rr = prof(y) + 0.04; n = BM @ unit(A(np.sin(a), 0.15, np.cos(a))); q = C1 + BM @ A(np.sin(a) * rr, y, np.cos(a) * rr); fs.append(carve(limb([(q - n * w * 0.4) * S, (q + n * w * 1.3) * S], [w * 1.15 * S, w * 0.65 * S], n=3), ball((q + n * w * 1.75) * S, w * 0.55 * S), 0.02 * S))
    return F(lambda P: np.min([f.f(P) for f in fs], 0), np.min([f.lo for f in fs], 0), np.max([f.hi for f in fs], 0))


def trap(S):
    """the jaw of a trap: an iron bow with teeth"""
    pts = [A(0.52, 0.56, 0.42), A(0.50, 0.42, 0.72), A(0.27, 0.34, 0.94), A(0, 0.32, 1.01), A(-0.27, 0.34, 0.94), A(-0.50, 0.42, 0.72), A(-0.52, 0.56, 0.42)]; fs = [limb([p * S for p in pts], [0.055 * S] * 7, [0.075 * S] * 7, n=15)]
    for x in (-0.42, -0.25, -0.085, 0.085, 0.25, 0.42): c = crom([p for p in pts], [0.5 - x * 0.62])[0]; fs.append(limb([c * S, (c + A(0, 0.13, 0.01)) * S, (c + A(0, 0.25, -0.02)) * S], [0.075 * S, 0.05 * S, 0.008 * S], n=4))
    for s in (1, -1): fs.append(ball(A(s * 0.52, 0.56, 0.42) * S, 0.10 * S))
    return melt(0.02 * S, *fs)


def ringat(c, ax, r, w, S, sq=0.0):
    M = np.stack([unit(np.cross(ax, A(0.3, 1, 0.1))), unit(np.cross(ax, np.cross(ax, A(0.3, 1, 0.1)))), unit(ax)], 1); return F(lambda P: (lambda q: np.hypot(np.hypot(q[:, 0], np.maximum(np.abs(q[:, 1]) - sq * S, 0)) - r * S, q[:, 2]) - w * S)((P - c * S) @ M), (c - r - w - sq - 0.05) * S, (c + r + w + sq + 0.05) * S)


def chain(S, p):
    e, h = p['arm2L'] / S, p['palmL'] / S; d = unit(h - e); fs = [ringat(e + (h - e) * t + A(0, 0, 0.02), d + A(0.12 * (-1) ** i, 0.10, 0), 0.175, 0.040, S) for i, t in enumerate((0.05, 0.38, 0.70))]; q = h + A(0.05, -0.20, 0.02)
    for i in range(4): fs.append(ringat(q + A(0.01 * i, -0.125 * i, 0), A(1, 0, 0.05) if i % 2 else A(0, 0, 1), 0.052, 0.020, S, 0.036))
    return F(lambda P: np.min([f.f(P) for f in fs], 0), np.min([f.lo for f in fs], 0), np.max([f.hi for f in fs], 0))


def xbones(p): S = KIND.size; return [('bell', 'root', tuple(PIV * S)), ('chain', 'palmL', tuple(p['palmL'] + A(0.05, -0.16, 0.02) * S))]


def extra(w, k, p, S):
    w.blob('bell', bell(S), 'bell', k(2300, 1250), 0.042 * S, sym=False, mark=(0, 0, 0, 1), tex=1.15); w.blob('knobs', knobs(S), 'bell', k(900, 380), 0.030 * S, sym=False, tex=0.8); w.blob('trap', trap(S), 'jaw', k(520, 280), 0.028 * S, tex=1.0)
    y = (p['palmL'][1] - 0.15 * S); w.blob('chain', chain(S, p), lambda P: np.where((P[:, 1] < y)[:, None], w.bone(P, 'chain'), w.bone(P, 'arm2L')), k(520, 230), 0.018 * S, sym=False, tex=0.7)
    q = lambda a, y: (C1 + BM @ A(np.sin(a) * (prof(y) + 0.05), y, np.cos(a) * (prof(y) + 0.05))) * S; t = lambda a, d: q(a, 0.02) + (BM @ A(np.sin(a) * 0.10, 0, np.cos(a) * 0.10) + A(0, -d, 0)) * S
    u = fin([q(a, 0.10) for a in (0.9, 0.35, -0.35, -0.9)], [t(a, d) for a, d in ((1.0, 0.20), (0.66, 0.34), (0.33, 0.18), (0.0, 0.30), (-0.33, 0.16), (-0.66, 0.38), (-1.0, 0.18))], R=k(5, 4), sub=k(3, 2), dip=0.4); w.grid('weed', u, w.bone(u.P, 'bell'), size=(200, 60), ink=0, us=u.u, vs=np.linspace(0, 1, u.P.shape[0]), mark=(0, 0.6, 0, 0))


def iron(c, b, name, h, base=0x7F8FB8):
    P, N = c.field_of(b, name); cv = cavity(c.foe.field[name], P, N, h); b.fill(base); b.lay(0xB9C8EA, ss(0.25, 0.75, N[:, 1]) * 0.8); b.lay(0x44507E, ss(-0.05, -0.6, N[:, 1]) * 0.8); S = KIND.size; n = np.sin(P[:, 0] * 3.4 / S + 1.3 * np.sin(P[:, 1] * 4.5 / S)) * np.sin(P[:, 2] * 4.2 / S + 1.1 * np.sin(P[:, 0] * 3 / S) + 0.6); b.lay(0xC8602E, ss(0.50, 0.55, n)); b.lay(0x8A3420, ss(0.74, 0.79, n)); b.lay(0x2A2244, ss(0.2, 0.5, cv)); b.lay(0xE4ECFF, ss(-0.2, -0.45, cv) * 0.8); return P, N


def dress(c, w):
    S = KIND.size; b = c.on('bell'); P, N = c.field_of(b, 'bell'); q = tobell(P, S); r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); y = q[:, 1]; out = ((N @ BM) * np.stack([np.sin(a), 0 * a, np.cos(a)], 1)).sum(1); cv = cavity(w.field['bell'], P, N, 0.05 * S)
    b.fill(0xD9923A); b.lay(0xFFD884, ss(0.35, 0.8, N[:, 1]) * 0.7); b.lay(0x8E4E28, ss(0.0, -0.7, N[:, 1]) * 0.75); run = 0.34 + 0.22 * np.sin(a * 5 + 1) + 0.14 * np.sin(a * 13); pat = np.maximum(ss(0.03, -0.03, np.abs(y - 1.0) - 0.16 - 0.05 * np.sin(a * 9)), ss(0.02, -0.02, y - run * 0.9)); b.lay(0x3FA08E, pat * 0.95); b.lay(0x8FE0C4, pat * ss(0.2, 0.7, N[:, 1]) * 0.7); b.lay(0x1F5E66, (1 - ss(0.012, 0.028, np.abs(y - run * 0.9))) * 0.8)
    for yy in (0.165, 0.90, 1.10): b.lay(0x5A2C1E, (1 - ss(0.010, 0.020, np.abs(y - yy))) * (out > 0))
    for ac in (0.0, np.pi):                                                                       # the ship's flower
        x, z = np.arctan2(np.sin(a - ac), np.cos(a - ac)) * 0.80, y - 0.55; rr = np.hypot(x, z); an = np.arctan2(z, x); pet = 0.20 + 0.055 * np.cos(an * 8); k = out > 0.2; b.lay(0x5A2C1E, (1 - ss(pet + 0.018, pet + 0.030, rr)) * k); b.lay(0xFFC23E, (1 - ss(pet, pet + 0.010, rr)) * k); b.lay(0xF07A2A, (1 - ss(0.02, 0.05, np.abs(np.sin(an * 4)) * rr)) * (rr < pet) * (rr > 0.08) * k * 0.8); b.lay(0x7A2E1E, (1 - ss(0.070, 0.080, rr)) * k)
    b.lay(0x3A1E38, ss(-0.1, -0.4, out) * (y < H0 * 0.93)); b.lay(0x3A1E28, ss(0.25, 0.55, cv) * 0.9); c.wound(b, crack_at(P, cracks(w.field['bell'], [((C1 + BM @ A(0.8, 0.5, 0.3)) * S, (0, 0.6, -0.4)), ((C1 + BM @ A(-0.8, 0.6, 0.2)) * S, (0, 0.6, -0.3)), ((C1 + BM @ A(0.1, 1.0, 0.75)) * S, (0.4, -0.4, 0))], 7, n=3, step=0.13 * S, length=9, w0=0.026 * S))); b.done()
    b = c.on('knobs'); P, N = c.field_of(b, 'knobs'); cv = cavity(w.field['knobs'], P, N, 0.03 * S); b.fill(0xF0E6F4); b.lay(0xB09AD4, ss(0.2, -0.5, N[:, 1])); b.lay(0x2A1550, ss(0.30, 0.50, cv)); b.done()
    b = c.on('trap'); P, N = iron(c, b, 'trap', 0.03 * S, 0x8A8FA8); b.lay(0xF4F0E4, ss(0.52, 0.60, P[:, 1] / S) * (P[:, 2] > 0.62 * S)); b.done(); b = c.on('chain'); iron(c, b, 'chain', 0.02 * S, 0x6E7896); b.done()
    b = c.on('weed'); v = b.v; f = np.abs(((b.u * 6 + 0.5) % 1) - 0.5) * 2; b.fill(0x1F6E5E); b.lay(0x3FA86E, ss(0.2, 0.7, v)); b.lay(0xA8E070, ss(0.75, 1.0, v)); b.lay(0x124A46, (1 - ss(0.06, 0.14, f)) * 0.9); b.lay(C.INKC, np.maximum(ss(0.93, 0.98, v), ss(0.97, 0.99, np.abs(b.u * 2 - 1)))); b.done()
    # the great claw: hull plate, riveted; its edge ground bright
    for part in ('palmR', 'fingR'):
        b = c.on(part); P, N = iron(c, b, part, 0.05 * KIND.cr * S); q = (P - w.p['palmR']) * A(-1, 1, 1) / (KIND.cr * S); b.lay(0xE8EEFF, ss(0.84, 0.88, q[:, 2])); b.lay(0x2A2244, 1 - ss(0.007, 0.014, np.abs(q[:, 2] - 0.86)))
        for z0 in (0.10, 0.36, 0.60): b.lay(0x2A2244, (1 - ss(0.006, 0.013, np.abs(q[:, 2] - z0)))); an = np.arctan2(q[:, 1], q[:, 0]); g = np.hypot((((an * 6 / np.pi) % 1) - 0.5) * 0.13, q[:, 2] - z0 - 0.045); b.lay(0x2A2244, 1 - ss(0.022, 0.028, g)); b.lay(0xD8E4FF, 1 - ss(0.013, 0.019, g))
        b.done()


def more(o, g, t): o['bell'] = (g('bell') * TILT, g('bellY'), g('bellR')); o['chain'] = (g('chain'), 0, g('chainR')); o['jaw'] = (g('jaw'), 0, 0)


KIND = C.Kind('rustjaw', size=1.42, cl=1.10, cr=1.95, stalk=0.22, er=0.20, thick=1.25, high=0.12, mouth='scowl', mark='plain', wounds=1, tris=2.3, square=470, atlas=1024, extra=extra, dress=dress, bones=xbones, more=more,
              shell=0xD8623A, shell2=0x8E3230, shell3=0xF2A05C, belly=0xF6CFA0, claw=0xE0704A, claw2=0x92343A, tip=0xFBE6C8, legc=0xCC5636, legc2=0x7E2A34, iris=0x3FC8B8)
def bones(): return C.bones(KIND)
def build(lod): return C.build(KIND, lod)
def paint(w, ao, size=2048): return C.paint(w, ao, size)


ATLAS = 1024; ATLAS_PHONE = 768; REACH = 0.7
VIEW = dict(at=(-0.2, 1.4, -0.2), span=8.2)
STRIP = dict(at=(-0.2, 1.6, 0.2), span=9.2)
