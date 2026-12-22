"""tyrant.py: Cindermaw, Tyrant of the Caldera: a crab that grew a volcano. Its crater wears a ring of black spikes for a
crown, the rock runs with fire down its gullies, and the face under it is a furnace door with teeth."""
import numpy as np

import crabs as C
from kit import ss, unit, fin, sheet, crack_at, cracks
from mesh import Piece
from sdf import A, F, ball, limb, melt, carve, rot, cavity

MC, MM, HM = A(0, 1.02, -0.20), rot(-9), 1.02
def tomt(P, S): return (P / S - MC) @ MM
def gully(a, y): return np.cos(a * 7 + 0.7 * np.sin(a * 2 + 1) + 0.9 * np.sin(y * 5))


def mount(S):
    def f(P):
        q = tomt(P, S); y = q[:, 1]; a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2]); t = np.clip(1 - y / HM, 0, 1.2); R = 0.33 + 0.60 * t ** 1.45 + 0.045 * gully(a, y) * ss(1.05, 0.7, y) + 0.02 * np.sign(np.sin(y * 15)) * ss(0.95, 0.6, y); hole = np.hypot(r, (y - HM - 0.02) * 1.15) - 0.265
        return S * 0.62 * np.maximum(np.maximum(np.maximum(r - R, y - HM), -0.12 - y), -hole)
    c = (MC + MM @ A(0, 0.45, 0)) * S; g = F(f, c - 1.15 * S, c + 1.25 * S); sp = []
    for i in range(7):                                                                             # the crown of the rim
        a = (i + 0.5) / 7 * 2 * np.pi; h = (0.34, 0.24, 0.40, 0.26, 0.40, 0.24, 0.34)[i]; o = lambda r, y: (MC + MM @ A(np.sin(a) * r, y, np.cos(a) * r)) * S; sp.append(limb([o(0.31, HM - 0.14), o(0.35, HM + h * 0.45), o(0.44, HM + h)], [0.105 * S, 0.075 * S, 0.008 * S], n=5))
    for s in (1, -1):                                                                              # and of its shoulders
        for x, y, z, d, h in ((0.74, 0.0, 0.22, (0.7, 0.75, 0.35), 0.40), (0.88, -0.05, -0.16, (0.9, 0.6, -0.1), 0.34), (0.70, 0.02, -0.52, (0.6, 0.6, -0.6), 0.30)): p = A(s * x, 1.04 + y, z - 0.06); d = unit(A(s * d[0], d[1], d[2])); sp.append(limb([(p - d * 0.12) * S, (p + d * h * 0.5) * S, (p + d * h + A(0, 0.06, 0)) * S], [0.15 * S, 0.10 * S, 0.010 * S], n=5))
    return melt(0.05 * S, g, *sp)


def xbones(p): S = KIND.size; return [('mount', 'root', tuple(MC * S))]


def extra(w, k, p, S):
    w.blob('mount', mount(S), 'mount', k(2100, 980), 0.034 * S, sym=False, tex=1.3); n = k(14, 9); a = np.arange(n) / n * 2 * np.pi
    q = Piece(np.array([[(MC + MM @ A(np.sin(i) * r, y, np.cos(i) * r)) * S for i in a] for r, y in ((0.27, HM - 0.12), (0.17, HM - 0.07), (0.004, HM - 0.02))])); w.grid('pool', q, w.bone(q.P, 'mount'), size=(120, 50), ink=0, mark=(0.75, 0, 0, 0))


ROCK, ROCK2, ROCK3, HOT, FIRE, WHITE = 0x5A3A5E, 0x33203E, 0x9A6C92, 0xFF5A1E, 0xFFA92E, 0xFFF0A0


def lava(c, b, d, w0, w1, k=1.0):
    """a crack at distance d: a hot line with a hotter heart"""
    b.lay(0x8E1A28, ss(w0 * 1.9, w0 * 1.5, d) * k); b.lay(HOT, ss(w0 * 1.15, w0 * 0.9, d) * k); b.lay(FIRE, ss(w1 * 1.2, w1 * 0.8, d) * k); c.glow(b, ss(w0 * 1.3, w0 * 0.8, d) * k * 0.9)


def rock(b, N, cv):
    b.fill(ROCK); b.lay(ROCK3, ss(0.35, 0.75, N[:, 1]) * 0.8); b.lay(ROCK2, ss(-0.05, -0.55, N[:, 1])); b.lay(ROCK2, ss(0.2, 0.5, cv)); b.lay(0xC89AB8, ss(-0.25, -0.5, cv) * 0.7)


def furnace(c, w, S, h):
    """a face like an oven: a jagged grin with the fire behind it"""
    b = c.on('body'); P, N = c.field_of(b, 'body'); P = P / S; x, y, fr = P[:, 0], P[:, 1] - h, P[:, 2] > 0.35; b.fill(0xD8382A); b.lay(0xFF6A32, ss(0.50, 0.64, y) * 0.7); b.lay(ROCK2, ss(0.72, 0.76, y)); b.lay(0x8E1E38, ss(0.44, 0.34, y)); b.lay(0xFFB04A, (1 - ss(0.05, 0.09, np.hypot(np.abs(x) - 0.60, (y - 0.60) * 1.2))) * fr * 0.7)
    top, bot = 0.625 + 0.42 * x * x, 0.445 + 0.95 * x * x; t = np.abs(((x * 6.5) % 1) - 0.5) * 2; u = np.abs(((x * 6.5 + 0.5) % 1) - 0.5) * 2; inn = (y < top) & (y > bot) & fr; b.lay(0x3A0A20, ((y < top + 0.022) & (y > bot - 0.022) & fr) * 1.0); b.lay(FIRE, inn * 1.0); b.lay(WHITE, inn * ss(0.05, 0.0, np.abs(y - (top + bot) / 2)))
    k = inn & ((y > top - 0.095 * (1 - t) - 0.012) | (y < bot + 0.075 * (1 - u) + 0.010)); b.lay(0x2A1226, k * 1.0); c.glow(b, (inn & ~k) * 1.0); b.done()


def dress(c, w):
    S = KIND.size; b = c.on('mount'); P, N = c.field_of(b, 'mount'); cv = cavity(w.field['mount'], P, N, 0.05 * S); q = tomt(P, S); a = np.arctan2(q[:, 0], q[:, 2]); y = q[:, 1]; r = np.hypot(q[:, 0], q[:, 2]); rock(b, N, cv); g = gully(a, y); i = np.floor((a + np.pi) / (2 * np.pi) * 7); low = 0.10 + 0.42 * np.abs(np.sin(i * 2.3 + 1)); on = ss(low - 0.02, low + 0.10, y) * (r < 0.80) * ss(HM + 0.03, HM - 0.03, y); lava(c, b, (g + 1) * 0.5, 0.17, 0.07, on)
    for yy in (0.24, 0.46, 0.70): b.lay(ROCK2, (1 - ss(0.008, 0.018, np.abs(y - yy - 0.03 * np.sin(a * 5 + yy * 9)))) * (g > -0.4) * (r < 0.85) * 0.8)
    inn = (r < 0.27) & (y > HM - 0.30) & (y < HM + 0.02); b.lay(HOT, inn * 1.0); c.glow(b, inn * 0.8); tip = ss(HM + 0.20, HM + 0.36, y); b.lay(0xE86A3A, tip * 0.8); c.wound(b, crack_at(P, cracks(w.field['mount'], [((MC + A(0.5, 0.4, 0.4)) * S, (0, 0.7, 0)), ((MC + A(-0.55, 0.35, 0.3)) * S, (0, 0.6, 0)), ((MC + A(0.1, 0.5, -0.5)) * S, (0.4, 0.4, 0))], 5, n=3, step=0.12 * S, length=8, w0=0.024 * S))); b.done()
    b = c.on('pool'); v = b.v; b.fill(HOT); b.lay(FIRE, ss(0.2, 0.45, v + 0.08 * np.sin(b.u * 19))); b.lay(WHITE, ss(0.6, 0.75, v + 0.06 * np.sin(b.u * 25 + 1))); c.glow(b, 1.0 + v * 0); b.done()
    furnace(c, w, S, KIND.high); coal(c, w, KIND)


def coal(c, w, K, box=1.25, n=70):
    """the shell and the claws: plates of cooled rock with the fire showing between"""
    S = K.size; b = c.on('shell'); P, N = c.field_of(b, 'shell'); cv = cavity(w.field['shell'], P, N, 0.06 * S); rock(b, N, cv); p = P / S - A(0, 0.8 + K.high, 0); lava(c, b, C.plates(p, n, 4, box), 0.035, 0.014, (N[:, 1] > -0.2) * 1.0); b.done()
    for s, n_, cc in ((1, 'L', K.cl), (-1, 'R', K.cr)):
        for part in ('palm', 'fing'):
            b = c.on(part + n_); P, N = c.field_of(b, part + n_); q = (P - w.p['palm' + n_]) * A(s, 1, 1) / (cc * S); cv = cavity(w.field[part + n_], P, N, 0.05 * cc * S); rock(b, N, cv); lava(c, b, C.plates(q - A(0, 0, 0.45), 34, 9, 0.62), 0.024, 0.009, ss(0.80, 0.70, q[:, 2])); t = ss(0.70, 0.78, q[:, 2] + 0.03 * np.sin(q[:, 1] * 40)); b.lay(HOT, t); b.lay(FIRE, ss(0.80, 0.86, q[:, 2])); b.lay(WHITE, ss(0.92, 0.98, q[:, 2])); c.glow(b, t * 0.8); b.done()


def more(o, g, t): o['mount'] = (g('mount'), 0, g('mountR'))


KIND = C.Kind('tyrant', size=1.24, cl=1.62, cr=1.62, stalk=0.20, er=0.20, thick=1.35, high=0.10, mouth='none', mark='none', wounds=0, tris=1.8, square=440, atlas=1024, extra=extra, dress=dress, bones=xbones, more=more,
              shell=ROCK, shell2=ROCK2, shell3=ROCK3, belly=0xD8382A, claw=ROCK, claw2=ROCK2, tip=FIRE, legc=0x54365A, legc2=0x2E1C3A, iris=0xFFB020)
MC = MC + A(0, KIND.high, 0)
def bones(): return C.bones(KIND)
def build(lod): return C.build(KIND, lod)
def paint(w, ao, size=2048): return C.paint(w, ao, size)


ATLAS = 1024; ATLAS_PHONE = 768; REACH = 0.6
VIEW = dict(at=(0, 1.35, 0.1), span=6.6)
STRIP = dict(at=(0, 1.45, 0.3), span=7.4)
