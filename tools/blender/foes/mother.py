"""mother.py: the Mother of Lures, Queen of the Hollow: a Stalker in mourning. A porcelain face with painted lips that opens
from ear to ear, five lights in a fan over her for a coronet, a torn veil down her back, and her eggs hung under her like lamps."""
import numpy as np

import crabs as C
import stalker as T
from kit import ss, unit, tube, line, globe, fin, crack_at, cracks
from sdf import A, F, ball, limb, melt, carve, rot, cavity

VIOLET, NIGHT, ORCHID, BONE, PINK = 0x5E34B4, 0x2C1266, 0xB07CFF, 0xFFF2FA, 0xFF4EC0
H = 0.72
def lures():
    o = []
    for i in range(5): s = (i - 2) / 2; o.append(([A(s * 0.34, 1.26 + H, -0.06), A(s * 0.86, 1.86 + H + 0.16 * (1 - abs(s)), -0.24), A(s * 1.18, 2.24 + H + 0.44 * (1 - abs(s)), 0.10), A(s * 1.34, 2.02 + H + 0.50 * (1 - abs(s)), 0.46)], 0.165 + 0.05 * (i == 2)))
    return o


EGG = [((0.0, 0.18, 0.05), .20), ((0.30, 0.20, -0.10), .16), ((-0.30, 0.21, -0.08), .165), ((0.14, 0.16, -0.36), .165), ((-0.17, 0.15, -0.38), .16)]
def xbones(p): S = KIND.size; return T.lbones(KIND, lures())(p) + [('veil1', 'root', tuple(A(0, 1.05 + H, -0.70) * S)), ('veil2', 'veil1', tuple(A(0, 0.75 + H, -1.10) * S)), ('eggs', 'root', tuple(A(0, 0.40 + H, -0.15) * S))]


def maw(S):
    """her lower face: it swings down and there is no end to it"""
    cup = ball(A(0, 0.55 + H, 0.42) * S, A(0.42, 0.24, 0.42) * S); top = 0.565 + H; f = F(lambda P: np.maximum(np.maximum(np.abs(cup.f(P)) - 0.030 * S, P[:, 1] - top * S - 0.10 * (P[:, 0] ** 2) / S), (0.36 * S - P[:, 2]) * 0.8), cup.lo - 0.05 * S, cup.hi + 0.05 * S); fs = [f]
    for x in (-0.30, -0.18, -0.06, 0.06, 0.18, 0.30): z = 0.42 + 0.40 * np.sqrt(max(0, 1 - (x / 0.42) ** 2)); fs.append(limb([A(x, top - 0.03, z - 0.02) * S, A(x * 0.96, top + 0.12 + 0.04 * (abs(x) < 0.1), z - 0.03) * S], [0.042 * S, 0.005 * S], n=3))
    return melt(0.012 * S, *fs)


def hand(): return melt(0.05, ball((0, 0.0, 0.24), (0.13, 0.17, 0.28)), limb([(0, -0.08, 0.36), (0, -0.20, 0.72), (0, -0.10, 1.10), (0, 0.06, 1.34)], [0.085, 0.075, 0.05, 0.005], n=11))
def nail(): return limb([(0, 0.06, 0.34), (0, 0.26, 0.66), (0, 0.24, 1.04), (0, 0.06, 1.36)], [0.075, 0.075, 0.05, 0.005], n=11)


def extra(w, k, p, S):
    T.lbuild(w, k, S, lures()); w.blob('maw', maw(S), 'jaw', k(420, 220), 0.024 * S, tex=1.1)
    for i, (c, r) in enumerate(EGG): q = globe((A(*c) + A(0, H, 0)) * S, A(r, r * 1.12, r) * S, k(7, 5), k(9, 6), (0, 1, 0)); w.grid(f'egg{i}', q, w.bone(q.P, 'eggs'), 'egg', (70, 60), ink=0.7, mark=(0.35, 0, 0.3, 0))
    n = 9; root = [A(np.sin(a) * 0.98, 1.02 + H, -0.06 - np.cos(a) * 0.84) * S for a in np.linspace(-1.5, 1.5, 7)]; tips = [A(np.sin(a) * (1.35 + 0.1 * (i % 2)), (0.10 if i % 2 else 0.42) + 0.25 * abs(a) ** 2, -0.30 - np.cos(a) * 1.30) * S for i, a in enumerate(np.linspace(-1.45, 1.45, n))]
    q = fin(root, tips, R=k(8, 5), sub=k(3, 2), dip=0.22, bow=A(0, 0.16, -0.10) * S); y = 0.72; w.grid('veil', q, line(w.sk, q.P, ['root', 'veil1', 'veil2'], 0.12 * S), size=(230, 130), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.3, 0, 0))


def dress(c, w):
    S = KIND.size; T.lpaint(c, VIOLET, NIGHT, PINK); b = c.on('egg'); v = b.v; b.fill(0xE86AF0); b.lay(0xFFC8FF, ss(0.55, 0.85, v)); b.lay(0x8A2AB0, (1 - ss(0.05, 0.09, np.hypot((((b.u) % 1) - 0.35) * 1.6, v - 0.55))) * 1.0); b.lay(NIGHT, ss(0.2, 0.12, v)); c.glow(b, ss(0.2, 0.6, v) * 0.7); b.done()
    b = c.on('veil'); u, v = b.u, b.v; f = np.abs(((u * 8 + 0.5) % 1) - 0.5) * 2; b.fill(0x3A1A7A); b.lay(0x7A4AE0, ss(0.35, 0.95, v)); b.lay(ORCHID, (1 - ss(0.04, 0.10, np.abs(v - 0.80 - 0.05 * np.cos(u * 16 * np.pi)))) * 0.9); b.lay(ORCHID, (1 - ss(0.05, 0.075, np.hypot((((u * 8) % 1) - 0.5) * 0.5, v - 0.62)))); b.lay(NIGHT, ss(0.90, 0.97, f) * 0.8); b.lay(PINK, ss(0.90, 0.93, v)); b.lay(C.INKC, np.maximum(ss(0.955, 0.985, v), ss(0.975, 0.99, np.abs(u * 2 - 1)))); b.done()
    b = c.on('body'); P = b.P / S; x, y, fr = P[:, 0], P[:, 1] - H, P[:, 2] > 0.30; b.fill(BONE); b.lay(0xD8B0EC, ss(0.74, 0.70, y) * 0); b.lay(NIGHT, (np.abs(x) > 0.60 + 0.05 * np.sin(y * 18)) * 1.0); b.lay(NIGHT, ss(0.76, 0.79, y)); b.lay(0x5A0E4A, (y < 0.565 + 0.10 * x * x) * fr); b.lay(PINK, (y < 0.50) * fr * (np.abs(x) < 0.3)); m = (y < 0.50) & fr & (np.abs(x) < 0.3); c.glow(b, m * 0.7); b.lay(0xFFFFFF, ((y < 0.565 + 0.10 * x * x) & (y > 0.515 + 0.30 * np.abs(((x * 9) % 1) - 0.5) * 0.2) & (np.abs(x) < 0.36) & fr) * 1.0)
    b.lay(0xFF9AC8, (1 - ss(0.06, 0.10, np.hypot(np.abs(x) - 0.42, (y - 0.66) * 1.3))) * fr * 0.9); b.done()
    b = c.on('maw'); P, N = c.field_of(b, 'maw'); q = P / S; x, y = q[:, 0], q[:, 1] - H; inn = (N * unit(P - A(0, 0.55 + H, 0.42) * S)).sum(1) < 0; b.fill(BONE); b.lay(0xC89AE0, ss(0.42, 0.34, y)); b.lay(0x8E1470, inn * 1.0); b.lay(0xFFFFFF, ss(0.570, 0.580, y - 0.10 * x * x)); lip = (1 - ss(0.030, 0.045, np.abs(y - 0.525 - 0.35 * x * x))) * (np.abs(x) < 0.17) * ~inn; b.lay(0xE81E7E, lip); b.lay(C.INKC, (1 - ss(0.006, 0.013, np.abs(y - 0.558 - 0.10 * x * x))) * ~inn); b.done()
    b = c.on('shell'); P, N = c.field_of(b, 'shell'); q = P / S - A(0, 0.8 + H, -0.06); up = N[:, 1] > 0; r = np.hypot(q[:, 0], q[:, 2] / 0.84); a = np.arctan2(q[:, 0], q[:, 2])
    for i in range(7): t = (i + 0.5) / 7 * 2 * np.pi; d = np.hypot(q[:, 0] - np.sin(t) * 0.62, q[:, 2] - np.cos(t) * 0.52); b.lay(NIGHT, (1 - ss(0.13, 0.142, d)) * up); b.lay(PINK, (1 - ss(0.095, 0.107, d)) * up); b.lay(0xFFD0F4, (1 - ss(0.05, 0.06, d)) * up)
    c.wound(b, crack_at(P, cracks(w.field['shell'], [((0.3 * S, (1.15 + H) * S, 0.3 * S), (0.5, 0, 0.5)), ((-0.4 * S, (1.1 + H) * S, 0.2 * S), (-0.5, 0, 0.3)), ((0.0, (1.15 + H) * S, -0.3 * S), (0.2, 0, -0.8))], 5, n=3, step=0.11 * S, length=8, w0=0.026 * S))); b.done()
    for n in 'LR':
        for part in ('palm', 'fing'): b = c.on(part + n); P, N = c.field_of(b, part + n); q = (P - w.p['palm' + n]) / S / KIND.cl; b.fill(VIOLET); b.lay(ORCHID, ss(0.35, 0.75, N[:, 1])); b.lay(NIGHT, ss(-0.2, -0.7, N[:, 1])); b.lay(BONE, ss(0.62, 0.66, q[:, 2])); b.lay(PINK, ss(1.10, 1.14, q[:, 2])); b.lay(NIGHT, 1 - ss(0.012, 0.024, np.abs(q[:, 2] - 0.62))); b.done()


def more(o, g, t): T.lmore(5)(o, g, t); o['veil1'] = (g('veil'), 0, 0); o['veil2'] = (g('veil'), 0, 0); o['eggs'] = (g('eggs'), 0, g('eggsR'))


KIND = C.Kind('mother', size=1.12, cl=1.30, cr=1.30, stalk=0.06, er=0.215, thick=0.85, legt=0.85, high=H, arch=0.95, leg=1.36, mouth='none', mark='none', tris=1.7, square=400, atlas=1024, extra=extra, dress=dress, bones=xbones, palm=hand, finger=nail, more=more,
              shell=VIOLET, shell2=NIGHT, shell3=ORCHID, belly=BONE, claw=VIOLET, claw2=NIGHT, tip=BONE, legc=0x5A34B0, legc2=0x2A1260, iris=0xFF3EA8)
def bones(): return C.bones(KIND)
def build(lod): return C.build(KIND, lod)
def paint(w, ao, size=2048): return C.paint(w, ao, size)


ATLAS = 1024; ATLAS_PHONE = 768; REACH = 0.5
VIEW = dict(at=(0, 1.95, 0.0), span=7.0)
STRIP = dict(at=(0, 1.95, 0.2), span=8.0)
