"""stalker.py: the Hollow Stalker: legs, mostly. A small mask of a face hung in the middle of eight tall hooks, two of them
scythes it folds like hands, and a pretty light on a stalk to look at instead."""
import numpy as np

import crabs as C
from kit import ss, unit, tube, line, globe, fin
from sdf import A, F, ball, limb, melt, carve, rot, cavity


def scythe(): return melt(0.04, ball((0, 0.0, 0.10), (0.13, 0.15, 0.18)), limb([(0, 0.02, 0.10), (0, 0.30, 0.46), (0, 0.32, 0.95), (0, 0.02, 1.40), (0, -0.36, 1.58)], [0.10, 0.085, 0.075, 0.055, 0.004], [0.12, 0.15, 0.17, 0.11, 0.006], n=16))
def spur(): return melt(0.03, limb([(0, 0.02, 0.20), (0, -0.16, 0.42), (0, -0.20, 0.66)], [0.055, 0.045, 0.006], n=6))


def lures(K):
    """[(points of the stalk, bulb size)], in the crab's units"""
    h = K.high; return [([A(0, 1.28 + h, 0.20), A(0, 1.85 + h, 0.16), A(0, 2.10 + h, 0.72), A(0, 1.72 + h, 1.12)], 0.16)]


def lbones(K, L):
    def f(p):
        S = K.size; o = []
        for i, (P, r) in enumerate(L):
            for j in range(3): o.append((f'l{i}{j}', 'root' if j == 0 else f'l{i}{j - 1}', tuple(P[j] * S)))
            o.append((f'b{i}', f'l{i}2', tuple(P[3] * S)))
        return o
    return f


def lbuild(w, k, S, L):
    for i, (P, r) in enumerate(L):
        J = [f'l{i}{j}' for j in range(3)] + [f'b{i}']; q = tube([p * S for p in P[:3]] + [(P[3] + A(0, r * 0.8, 0)) * S], np.array([0.055, 0.040, 0.030, 0.026]) * S, C=k(5, 4), R=k(9, 6), up=(1, 0, 0)); w.grid(f'stem{i}', q, line(w.sk, q.P, J, 0.08 * S), 'stem', (30, 110), ink=0.7)
        q = globe(P[3] * S, A(r * 0.9, r * 1.15, r * 0.9) * S, k(7, 5), k(9, 6), (0, 1, 0)); w.grid(f'bulb{i}', q, w.bone(q.P, f'b{i}'), 'bulb', (70, 60), ink=0.6, mark=(0.6, 0, 0, 0))


def lpaint(c, stem, stem2, lamp=0xFF5AD0):
    b = c.on('stem'); b.fill(stem); b.lay(stem2, (np.abs(((b.v * 7) % 1) - 0.5) < 0.16) * 0.9); b.done(); b = c.on('bulb'); v = b.v; b.fill(lamp); b.lay(0xFFB0F0, ss(0.35, 0.75, v)); b.lay(0xFFFFFF, ss(0.72, 0.80, v + 0.05 * np.sin(b.u * 6.283 * 2))); b.lay(stem2, ss(0.16, 0.12, v)); c.glow(b, ss(0.14, 0.3, v)); b.done()


def lmore(n):
    def f(o, g, t):
        for i in range(n):
            s = 0 if n == 1 else (i / (n - 1) - 0.5) * 2; o[f'l{i}0'] = (g('lure'), 0, -s * g('fanl') + g('lureR')); o[f'l{i}1'] = (g('lure') * 0.8 + g('hook'), 0, -s * g('fanl') * 0.3); o[f'l{i}2'] = (g('hook'), 0, 0)
    return f


def lspr(n): return [([f'l{i}0', f'l{i}1', f'l{i}2'], 70, 6) for i in range(n)]


def fangs(S, h):
    return C.many([limb([A(s * 0.20, 0.50 + h, 0.70) * S, A(s * 0.24, 0.36 + h, 0.84) * S, A(s * 0.10, 0.20 + h, 0.88) * S], [0.075 * S, 0.06 * S, 0.006 * S], n=6) for s in (1, -1)])


def extra(w, k, p, S): lbuild(w, k, S, lures(KIND)); w.blob('fangs', fangs(S, KIND.high), 'jaw', k(110, 60), 0.026 * S, tex=0.7)


VIOLET, NIGHT, ORCHID, BONE, PINK = 0x7A48C8, 0x3E1E7E, 0xC08AFF, 0xF6E8FF, 0xFF5AD0
def dress(c, w):
    S, h = KIND.size, KIND.high; lpaint(c, VIOLET, NIGHT); b = c.on('fangs'); P = b.P / S; b.fill(BONE); b.lay(0xB890E0, ss(0.40, 0.52, P[:, 1] - h)); b.lay(PINK, ss(0.27, 0.22, P[:, 1] - h)); b.done()
    b = c.on('body'); P = b.P / S; x, y, fr = P[:, 0], P[:, 1] - h, P[:, 2] > 0.35; b.fill(BONE); b.lay(0xB890E0, ss(0.46, 0.36, y)); b.lay(NIGHT, ss(0.72, 0.76, y)); b.lay(NIGHT, (np.abs(x) > 0.52 + 0.10 * np.sin(y * 16)) * 1.0); b.lay(0x2A0E4E, (1 - ss(0.0, 0.012, (np.abs(x) / 0.17) ** 1.4 + ((y - 0.47) / 0.10) ** 2 - 1)) * fr)
    for s in (1, -1):
        for ex, ey, r in ((0.40, 0.585, .042), (0.47, 0.50, .030)): d = np.hypot(x - s * ex, y - ey); b.lay(NIGHT, (1 - ss(r + 0.010, r + 0.02, d)) * fr); m = (1 - ss(r - 0.01, r, d)) * fr; b.lay(PINK, m); c.glow(b, m * 0.8)
    b.done(); b = c.on('shell'); P, N = c.field_of(b, 'shell'); q = P / S - A(0, 0.8 + h, -0.06); up = N[:, 1] > 0                                        # two false eyes on its back
    for s in (1, -1): d = np.hypot((q[:, 0] - s * 0.40) * 1.0, (q[:, 2] + 0.26) * 1.25); b.lay(NIGHT, (1 - ss(0.27, 0.285, d)) * up); b.lay(PINK, (1 - ss(0.20, 0.215, d)) * up); b.lay(0xFFC0F0, (1 - ss(0.13, 0.145, d)) * up); b.lay(NIGHT, (1 - ss(0.07, 0.085, d)) * up)
    b.done()
    for n in 'LR':
        b = c.on('palm' + n); P, N = c.field_of(b, 'palm' + n); q = (P - w.p['palm' + n]) / S / KIND.cl; b.fill(VIOLET); b.lay(ORCHID, ss(0.35, 0.75, N[:, 1])); e = q[:, 1] - np.interp(q[:, 2], [0.1, 0.46, 0.95, 1.40, 1.58], [0.02, 0.30, 0.32, 0.02, -0.36]); b.lay(BONE, ss(0.0, -0.03, e) * ss(0.35, 0.45, q[:, 2])); b.lay(NIGHT, (1 - ss(0.010, 0.022, np.abs(e + 0.012))) * ss(0.35, 0.45, q[:, 2])); b.lay(BONE, ss(1.36, 1.42, q[:, 2])); b.done()


KIND = C.Kind('stalker', size=0.66, cl=1.15, cr=1.15, stalk=0.10, er=0.20, thick=0.80, legt=0.80, high=0.62, arch=0.90, leg=1.40, mouth='none', mark='none', tris=0.80, extra=extra, dress=dress, palm=scythe, finger=spur, more=lmore(1),
              shell=VIOLET, shell2=NIGHT, shell3=ORCHID, belly=BONE, claw=VIOLET, claw2=NIGHT, tip=BONE, legc=0x6A3CB8, legc2=0x341A6A, iris=0xE83AB0)
KIND.bones = lbones(KIND, lures(KIND))
def bones(): return C.bones(KIND)
def build(lod): return C.build(KIND, lod)
def paint(w, ao, size=2048): return C.paint(w, ao, size)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.25
VIEW = dict(at=(0, 0.95, 0.15), span=3.7)
STRIP = dict(at=(0, 0.95, 0.2), span=4.2)
