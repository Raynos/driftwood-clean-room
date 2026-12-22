"""crabs.py: the crab family (V3, lane foes), one build and one set of controls for all of them; sandcrab.py, pincer.py and
rustjaw.py each say what theirs is. A crab is a dish of shell with a scalloped rim over a pale round body that carries the
face, eyes on stalks, two arms with a real claw each, six legs whose feet stay where they are put (`legs`).
Built with the shell one unit half across, then sized (`size`). Origin: on the sand under its middle; +Z ahead, +X its left."""
import numpy as np

from kit import Foe, Rig, Paint, line, sheet, fin, globe, tube, crom, ss, unit, cracks, crack_at
from sdf import A, F, ball, box, limb, melt, carve, both, rot, cavity

INKC = 0x24122E
LZ = (0.34, -0.10, -0.52)


class Kind:
    """what one crab is: size, claw sizes, eyes, legs, colours, and what it wears (`extra` builds it, `dress` paints it)"""
    def __init__(self, name, **k):
        self.name = name; self.size, self.cl, self.cr, self.stalk, self.er, self.thick, self.leg, self.high = 1.0, 1.0, 1.0, 0.44, 0.23, 1.0, 1.0, 0.0
        self.shell, self.shell2, self.shell3, self.belly, self.claw, self.claw2, self.tip, self.legc, self.legc2, self.iris = 0xF58A3C, 0xD9542E, 0xFFC070, 0xFFF0D0, 0xFF6E54, 0xD23C48, 0xFFF3E0, 0xF08048, 0xB8402E, 0x7A3A1E
        self.extra = self.dress = self.bones = self.palm = self.finger = None; self.arch, self.legt = 0.0, 0.0; self.mouth = 'smirk'; self.mark = 'spots'; self.__dict__.update(k)


def place(K):
    """where each joint is, in the crab's own units"""
    h = K.high; o = {'body': A(0, 0.70 + h, 0)}
    for s, n, c in ((1, 'L', K.cl), (-1, 'R', K.cr)):
        d = c - 1; o['arm1' + n] = A(s * 0.62, 0.58 + h, 0.44); o['arm2' + n] = A(s * (1.10 + 0.22 * d), 0.56 + h * 0.8 + 0.06 * d, 0.70 - 0.05 * d); o['palm' + n] = A(s * (1.02 + 0.36 * d), 0.66 + h * 0.6 + 0.14 * d, 1.04 - 0.02 * d); o['fing' + n] = o['palm' + n] + A(0, 0.10, 0.50) * c
        o['stalk' + n] = A(s * 0.22, 0.98 + h, 0.60); o['eye' + n] = A(s * (0.24 + 0.10 * K.stalk), 1.02 + h + K.stalk, 0.70); o['lid' + n] = o['eye' + n]
        for i, z in enumerate(LZ): g = K.leg; o[f'hip{i}{n}'] = A(s * 0.66, 0.56 + h, z * 0.80); o[f'knee{i}{n}'] = A(s * (1.22 + 0.10 * (i == 1)) * (0.6 + 0.4 * g), 0.80 + h + K.arch, z * 1.35); o[f'foot{i}{n}'] = A(s * (1.58 + 0.12 * (i == 1)) * (0.45 + 0.55 * g), 0.0, z * 1.85)
    o['jaw'] = A(0, 0.52 + h, 0.55); return {k: v * K.size for k, v in o.items()}


def bones(K):
    p = place(K); b = [('root', None, tuple(p['body'])), ('jaw', 'root', tuple(p['jaw']))]
    for n in 'LR':
        b += [('stalk' + n, 'root', tuple(p['stalk' + n])), ('lid' + n, 'stalk' + n, tuple(p['lid' + n])), ('arm1' + n, 'root', tuple(p['arm1' + n])), ('arm2' + n, 'arm1' + n, tuple(p['arm2' + n])), ('palm' + n, 'arm2' + n, tuple(p['palm' + n])), ('fing' + n, 'palm' + n, tuple(p['fing' + n]))]
        for i in range(3): b += [(f'hip{i}{n}', 'root', tuple(p[f'hip{i}{n}'])), (f'knee{i}{n}', f'hip{i}{n}', tuple(p[f'knee{i}{n}']))]
    return b + (K.bones(p) if K.bones else [])


# ---- the sculpt ---------------------------------------------------------------------------------------
def put(f, at, k, s=1):
    """a part made at its own origin, sized by k, set at `at`, mirrored for the right side"""
    m = A(s, 1, 1); lo, hi = f.lo * k * m, f.hi * k * m; return F(lambda P: k * f.f((P - at) * m / k), at + np.minimum(lo, hi), at + np.maximum(lo, hi))


def shell(K):
    h = K.high; c = A(0, 0.80 + h, -0.06)
    def f(P):
        q = P - c; a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0] / 1.0, q[:, 2] / 0.84); sc = 1 + 0.035 * np.cos(a * 11) * ss(0.7, 1.0, r); front = 0.10 * np.exp(-(a / 0.5) ** 2) * ss(0.6, 1.0, r); rr = r / sc + front; top = 0.56 * np.sqrt(np.clip(1 - np.clip(rr, 0, 1) ** 2.3, 0, 1)) + 0.05
        return np.maximum(np.maximum(q[:, 1] - top, -(q[:, 1] + 0.05 - 0.10 * (1 - np.clip(rr, 0, 1)))), (rr - 1) * 0.85) * 0.75
    dish = F(f, c - A(1.12, 0.14, 0.98), c + A(1.12, 0.70, 0.98)); g = F(lambda P: dish.f(P) - 0.045, dish.lo - 0.06, dish.hi + 0.06)
    return melt(0.10, g, both(ball((0.40, 1.06 + h, 0.34), (0.26, 0.19, 0.24))), ball((0, 1.16 + h, -0.24), (0.46, 0.24, 0.38)))


def body(K): h = K.high; return melt(0.12, ball((0, 0.60 + h, 0.10), (0.80, 0.34, 0.68)), both(ball((0.36, 0.56 + h, 0.48), (0.30, 0.22, 0.26))))


def palm(): return melt(0.06, ball((0, 0.02, 0.30), (0.215, 0.285, 0.36)), limb([(0, -0.10, 0.48), (0, -0.19, 0.74), (-0.03, -0.13, 0.92), (-0.05, 0.0, 1.04)], [0.13, 0.115, 0.07, 0.008], n=9), ball((0, -0.045, 0.70), (0.05, 0.055, 0.06)), ball((0, 0.24, 0.12), (0.08, 0.07, 0.10)))


def finger(): return melt(0.05, limb([(0, 0.06, 0.44), (0, 0.27, 0.60), (-0.03, 0.27, 0.86), (-0.06, 0.09, 1.08)], [0.10, 0.125, 0.085, 0.008], n=10), ball((0, 0.14, 0.74), (0.045, 0.05, 0.055)))


def build(K, lod):
    p = place(K); S = K.size; sk = Rig(bones(K)); w = Foe(K.name, sk, lod, K.__dict__.get('atlas', 512)); w.K, w.p = K, p; k = w.k; R = 'root'; big = K.__dict__.get('tris', 1.0); T = lambda d, m: (int(d * big), int(m * big)); Z = lambda f: F(lambda P: S * f.f(P / S), f.lo * S, f.hi * S)
    w.blob('shell', Z(shell(K)), R, k(*T(560, 300)), 0.050 * S, tex=1.35, sym=K.mark != 'none'); w.blob('body', Z(body(K)), R, k(*T(300, 160)), 0.050 * S, tex=1.35)
    for s, n, c in ((1, 'L', K.cl), (-1, 'R', K.cr)):
        q = 0.8 + 0.45 * (c - 1); w.blob('palm' + n, put((K.palm or palm)(), p['palm' + n], c * S, s), 'palm' + n, k(*T(230 * q, 130 * q)), 0.036 * c * S, sym=False, tex=1.2); w.blob('fing' + n, put((K.finger or finger)(), p['palm' + n], c * S, s), 'fing' + n, k(*T(120 * q, 74 * q)), 0.032 * c * S, sym=False, tex=1.2)
        a, b_, e = p['arm1' + n] - A(s * 0.14, 0, 0.10) * S, p['arm2' + n], p['palm' + n]; t = K.thick * S * (0.8 + 0.2 * c); q = tube([a, (a + b_) / 2 + A(s * .02, -.02, 0) * S, b_, (b_ + e) / 2, e + A(0, 0, 0.10) * S * c], np.array([0.13, 0.12, 0.155, 0.125, 0.15]) * t, C=k(8, 6), R=k(9, 7), up=(0, 1, 0)); w.grid('arm' + n, q, line(sk, q.P, ['arm1' + n, 'arm2' + n, 'palm' + n], 0.10 * S), 'arm', (60, 90))
        for i in range(3):
            hp, kn, ft = (p[f'{j}{i}{n}'] for j in ('hip', 'knee', 'foot')); q = tube([hp - A(s * 0.12, 0, 0) * S, (hp + kn) / 2 + A(0, 0.05, 0) * S, kn, kn * 0.52 + ft * 0.48 + A(s * 0.09, 0.03, 0) * S, ft], np.array([0.115, 0.120, 0.105, 0.075, 0.012]) * (K.legt or K.thick) * S, np.array([0.13, 0.15, 0.13, 0.09, 0.012]) * (K.legt or K.thick) * S, C=k(6, 5), R=k(9, 7), up=(0, 1, 0)); w.grid(f'leg{i}{n}', q, line(sk, q.P, [f'hip{i}{n}', f'knee{i}{n}'], 0.09 * S)if False else lw(sk, q.P, f'hip{i}{n}', f'knee{i}{n}', p, S), 'leg', (56, 150))
        e0, e1 = p['stalk' + n] - A(0, 0.10, 0.02) * S, p['eye' + n]; q = tube([e0, (e0 + e1) / 2, e1], np.array([0.085, 0.066, 0.075]) * S * (K.er / 0.23) ** 0.5, C=k(7, 5), R=k(5, 4), up=(0, 0, 1)); w.grid('stalk' + n, q, w.bone(q.P, 'stalk' + n), 'stalk', (40, 50))
        L = look(s); q = globe(p['eye' + n], K.er * S, k(8, 6), k(12, 9), L); w.grid('eye' + n, q, w.bone(q.P, 'stalk' + n), 'eye', (96, 64), ink=0.8, mark=(0, 0.3, 0, 0)); q = lid(p['eye' + n], (K.er + 0.022) * S, L, k(5, 4), k(11, 8)); w.grid('lid' + n, q, w.bone(q.P, 'lid' + n), 'lid', (60, 40), ink=0.6)
    if K.extra: K.extra(w, k, p, S)
    w.build(K.__dict__.get('square', 330)); return w


def many(fs): return F(lambda P: np.min([f.f(P) for f in fs], 0), np.min([f.lo for f in fs], 0), np.max([f.hi for f in fs], 0))


def plates(P, n, seed, box=1.0):
    """cracked ground: for each point how far it is from the nearest edge between two plates"""
    s = (np.random.default_rng(seed).random((n, 3)) * 2 - 1) * box; d = np.sort(np.linalg.norm(P[:, None] - s[None], axis=2), axis=1); return d[:, 1] - d[:, 0]


def look(s): return unit(A(s * 0.10, -0.04, 1))


def lw(sk, P, a, b, p, S):
    """hip and knee: everything beyond the knee's height plane goes with the shin"""
    P = np.asarray(P, float).reshape(-1, 3); h, kn, f = p[a], p[b], p[b.replace('knee', 'foot')]; n = unit(unit(f - kn) + unit(kn - h)); t = ss(-0.05 * S, 0.05 * S, (P - kn) @ n); e = np.eye(len(sk.names)); return np.outer(1 - t, e[sk.index[a]]) + np.outer(t, e[sk.index[b]])


def lid(c, r, L, R, C):
    s = unit(np.cross([0, 1, 0], L)); up = np.cross(L, s); th = np.linspace(0.62, 2.55, R)[:, None]; ph = np.linspace(0.03, np.pi - 0.03, C)[None]; from mesh import Piece
    d = np.cos(ph)[..., None] * s + np.sin(ph)[..., None] * (np.cos(th)[..., None] * L + np.sin(th)[..., None] * up); return Piece(c + d * r, closed=False)


# ---- the paint ----------------------------------------------------------------------------------------
def paint(w, ao, size=1024):
    K, p, S = w.K, w.p, w.K.size; c = Paint(w, size); h = K.high
    b = c.on('shell'); P, N = c.field_of(b, 'shell'); P = P / S; cv = cavity(w.field['shell'], P * S, N, 0.07 * S); q = P - A(0, 0.80 + h, -0.06); a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2] / 0.84); up = N[:, 1]
    b.fill(K.shell); b.lay(K.shell3, ss(0.55, 1.0, up) * ss(0.75, 0.2, r) * 0.6); b.lay(K.shell2, ss(0.66, 0.90, r) * 0.85); rib = np.abs(((a * 11 / (2 * np.pi)) % 1) - 0.5); b.lay(K.shell2, (1 - ss(0.03, 0.07, 0.5 - rib)) * ss(0.62, 0.72, r) * 0.9)
    for sd in (1, -1): d = np.hypot(q[:, 0] - sd * 0.62, q[:, 2] + 0.08); b.lay(K.shell2, (1 - ss(0.014, 0.026, np.abs(d - 0.46))) * (np.abs(q[:, 0]) < 0.42) * (up > 0) * 0.85)
    rl = r / (1 + 0.035 * np.cos(a * 11)); b.lay(K.shell2, ss(0.90, 0.94, rl) * (up < 0.35)); b.lay(K.belly, ss(-0.25, -0.5, up)); b.lay(K.shell2, ss(0.20, 0.45, cv) * 0.7)
    if K.mark == 'spots':
        for x, z, rr in ((0.52, -0.12, .085), (-0.50, 0.10, .07), (0.30, -0.48, .06), (-0.34, -0.42, .095), (0.70, 0.18, .05), (-0.72, -0.20, .055), (-0.62, -0.02, .03), (0.12, -0.62, .035)): d = np.hypot(q[:, 0] - x, q[:, 2] - z); b.lay(K.belly, (1 - ss(rr - 0.012, rr, d)) * (up > 0))
    c.wound(b, crack_at(P * S, cracks(w.field['shell'], [((0.3 * S, (1.15 + h) * S, 0.2 * S), (0.5, 0, 0.5)), ((-0.4 * S, (1.1 + h) * S, 0.0), (-0.5, 0, 0.3)), ((0.0, (1.15 + h) * S, -0.3 * S), (0.2, 0, -0.8))], 5, n=3, step=0.11 * S, length=8, w0=0.022 * S))) if K.__dict__.get('wounds') else None; b.done()
    b = c.on('body'); P, N = c.field_of(b, 'body'); P = P / S; y = P[:, 1] - h; b.fill(K.belly); b.lay(K.shell2, ss(0.72, 0.76, y) * 0.9); b.lay(0xE8B48C if K.mouth == 'smirk' else K.shell2, ss(0.42, 0.28, y) * 0.7); fr = P[:, 2] > 0.4; x = P[:, 0]
    if K.mouth == 'smirk':
        b.lay(0xFF9E8E, (1 - ss(0.05, 0.10, np.hypot(np.abs(x) - 0.42, (y - 0.60) * 1.3))) * fr * 0.8); m = y - (0.545 + 0.55 * x * x + 0.10 * x); b.lay(0x5A1626, ((m < 0.0) & (m > -0.085 + 0.7 * x * x)) * (np.abs(x) < 0.24) * fr); b.lay(0xFF6E7E, ((m < -0.045) & (m > -0.085 + 0.7 * x * x)) * (np.abs(x) < 0.2) * fr); b.lay(INKC, (1 - ss(0.010, 0.020, np.abs(m))) * (np.abs(x) < 0.29) * fr); b.lay(0xFFFFFF, ((np.abs(x - 0.10) < 0.034) & (m < -0.005) & (m > -0.058 + np.abs(x - 0.10) * 0.8)) * fr)
    elif K.mouth == 'scowl':
        m = y - (0.56 - 0.75 * x * x); b.lay(0x4A1024, ((m < 0.0) & (m > -0.10)) * (np.abs(x) < 0.30) * fr); b.lay(INKC, (1 - ss(0.012, 0.024, np.abs(m))) * (np.abs(x) < 0.35) * fr)
        for tx in (-0.20, -0.07, 0.07, 0.20): b.lay(0xFFF6DC, ((np.abs(x - tx) < 0.045) & (m < -0.004) & (m > -0.075 + np.abs(x - tx) * 0.9)) * fr)
    b.done()
    for s, n, cc in ((1, 'L', K.cl), (-1, 'R', K.cr)):
        for part in ('palm', 'fing'):
            b = c.on(part + n); P, N = c.field_of(b, part + n); q = (P - p['palm' + n]) * A(s, 1, 1) / (cc * S); cv = cavity(w.field[part + n], P, N, 0.05 * cc * S); b.fill(K.claw); b.lay(K.claw2, ss(0.0, -0.75, N[:, 1]) * 0.7); b.lay(K.shell3, ss(0.45, 0.85, N[:, 1]) * ss(0.55, 0.35, q[:, 2]) * 0.55); t = ss(0.70, 0.76, q[:, 2] + 0.03 * np.sin(q[:, 1] * 40)); b.lay(K.tip, t)
            b.lay(K.claw2, (1 - ss(0.008, 0.018, np.abs(q[:, 2] + 0.03 * np.sin(q[:, 1] * 40) - 0.71)))); b.lay(K.claw2, ss(0.16, 0.42, cv) * (1 - t))
            if part == 'palm':
                for z, y, rr in ((0.28, 0.12, .045), (0.40, -0.02, .03), (0.16, 0.0, .032), (0.33, -0.12, .025)): d = np.hypot(q[:, 2] - z, q[:, 1] - y); b.lay(K.tip, (1 - ss(rr - 0.008, rr, d)) * (q[:, 0] > 0) * 0.9)
            b.done()
    b = c.on('arm'); b.fill(K.legc); b.lay(K.legc2, ss(0.40, 0.46, b.v) * ss(0.60, 0.54, b.v)); b.lay(K.legc2, (np.abs(((b.u + 0.25) % 1) - 0.5) < 0.18) * 0.5); b.done()
    b = c.on('leg'); v = b.v; b.fill(K.legc); b.lay(K.shell3, (1 - ss(0.05, 0.09, np.abs(v - 0.30))) * 0.7); b.lay(K.legc2, 1 - ss(0.030, 0.045, np.abs(v - 0.50))); b.lay(K.legc2, ss(0.72, 0.92, v)); b.lay(K.legc2, (np.abs(((b.u + 0.25) % 1) - 0.5) < 0.15) * 0.45); b.done()
    b = c.on('stalk'); b.fill(K.legc); b.lay(K.legc2, (np.abs(((b.v * 2.5) % 1) - 0.5) < 0.14) * 0.8); b.done()
    b = c.on('eye'); Lp = np.where(b.P[:, :1] > 0, look(1), look(-1)); ec = np.where(b.P[:, :1] > 0, p['eyeL'], p['eyeR']); d = unit(b.P - ec); sx = unit(np.cross(np.tile(A(0, 1, 0), (len(d), 1)), Lp)); u_ = np.cross(Lp, sx); x, y, fr = (d * sx).sum(1), (d * u_).sum(1), (d * Lp).sum(1) > 0; x = x * np.where(b.P[:, 0] > 0, 1, -1) + 0.10
    b.fill(0xFFFDF8); b.lay(0xC9BCE0, ss(-0.35, -0.8, y) * 0.8); b.lay(K.legc, ss(-0.55, -0.75, (d * Lp).sum(1))); r = np.hypot(x / 0.88, y); b.lay(INKC, ss(0.66, 0.61, r) * fr); b.lay(K.iris, ss(0.56, 0.51, r) * fr); b.lay(0xFFC26A, ss(0.55, 0.2, np.hypot(x, y + 0.34) / 0.8) * (r < 0.52) * fr * 0.8); b.lay(0x12060F, ss(0.34, 0.29, r) * fr); b.lay(0xFFFFFF, ss(0.20, 0.15, np.hypot(x + 0.20, y - 0.24)) * fr); b.lay(0xFFFFFF, ss(0.09, 0.05, np.hypot(x - 0.18, y + 0.24)) * fr); b.done()
    b = c.on('lid'); b.fill(K.shell); b.lay(K.shell2, ss(0.55, 1.0, b.v) * 0.5); c.glow(b, 0.35); b.lay(INKC, ss(0.13, 0.08, b.v)); b.done()
    if K.dress: K.dress(c, w)
    if ao is not None: g = np.repeat(np.repeat(ao, size // ao.shape[0], 0), size // ao.shape[1], 1); k = 0.35 + 0.65 * ss(0.10, 0.75, g)[..., None]; c.C = np.where((c.part >= 0)[..., None], c.C * (np.array([0.52, 0.36, 0.58]) * (1 - k) + k), c.C)
    return c


# ---- the controls -------------------------------------------------------------------------------------
def two(a, n):
    """a frame whose z runs along a and whose x is as near n as may be"""
    z = unit(a); x = unit(n - z * (n @ z)); return np.stack([x, np.cross(z, x), z], 1)


def rigger(K):
    from anim import about
    from pose import eul
    p = place(K); S = K.size; O = p['body']
    def rig(c, t):
        import math
        g = lambda k: c.get(k, 0.0); at = A(g('x'), g('y'), g('z')) * S; B = eul((g('pitch'), g('yaw'), g('roll'))); o = {'at': tuple(at), 'root': B, 'jaw': (g('jaw'), 0, 0)}
        for s, n in ((1, 'L'), (-1, 'R')):
            v = lambda q: g(q) + g(q + n)
            o['arm1' + n] = (-v('up') * 0.6, s * v('out') * 0.6, s * v('tilt') * 0.5); o['arm2' + n] = (-v('up') * 0.4, s * v('out') * 0.4, 0); o['palm' + n] = (-v('wrist'), -s * v('cock'), s * v('turn')); o['fing' + n] = (-v('grip'), 0, 0)
            o['stalk' + n] = (v('eyes'), 0, -s * v('splay')); o['lid' + n] = about(A(0, 0, 1), -s * v('cross')) @ about(A(1, 0, 0), v('lid'))
            for i in range(3):
                h, kn, f = p[f'hip{i}{n}'], p[f'knee{i}{n}'], p[f'foot{i}{n}']; ph = (g('gait') + 0.5 * ((i + (s > 0)) % 2)) % 1.0; st = 1 - ph / 0.6 * 2 if ph < 0.6 else -1 + (ph - 0.6) / 0.4 * 2; up = 0 if ph < 0.6 else math.sin((ph - 0.6) / 0.4 * math.pi)
                tgt = f * A(1 + g('wide'), 1, 1) + A(st * g('stepX'), up * g('step') + v('foot') , st * g('stepZ')) * S; Hw = O + at + B @ (h - O)
                if g('air') > 0: k = g('air'); fl = O + at + B @ (f * A(0.80, 1, 0.9) + A(0, 0.25 * S + 0.16 * S * math.sin(6.283 * (g('kick') + i * 0.31 + (s > 0) * 0.5)), 0.10 * S * math.cos(6.283 * (g('kick') + i * 0.4))) - O); tgt = tgt * (1 - k) + fl * k
                l1, l2 = np.linalg.norm(kn - h), np.linalg.norm(f - kn); d = tgt - Hw; D = min(max(np.linalg.norm(d), abs(l1 - l2) * 1.02), (l1 + l2) * 0.999); dn = unit(d); pole = B @ A(s * 0.35, 1, 0); m = unit(pole - dn * (pole @ dn)); ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D); kw = Hw + dn * l1 * ca + m * l1 * math.sqrt(max(0, 1 - ca * ca)); fw = Hw + dn * D
                nr = np.cross(kn - h, f - kn); nw = np.cross(kw - Hw, fw - kw); R1 = two(kw - Hw, nw) @ two(kn - h, nr).T; R2 = two(fw - kw, nw) @ two(f - kn, nr).T; o[f'hip{i}{n}'] = B.T @ R1; o[f'knee{i}{n}'] = R1.T @ R2
        if K.__dict__.get('more'): K.more(o, g, t)
        return o
    return rig
