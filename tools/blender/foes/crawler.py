"""crawler.py: the Glowback Crawler: half crab, half rhinoceros beetle, a miner with its own lamps: a horn to break the
ground, shovels for claws, and a ridge of light grown down its back."""
import numpy as np

import crabs as C
from kit import ss, unit
from sdf import A, F, ball, limb, melt, carve, rot, cavity

GEM = [((0.0, 1.30, 0.02), (0, 1, 0.12), .15, .50), ((0.20, 1.24, -0.24), (0.42, 1, -0.2), .125, .40), ((-0.22, 1.25, -0.20), (-0.5, 1, -0.1), .13, .46), ((0.03, 1.20, -0.52), (0.1, 1, -0.7), .125, .42), ((-0.40, 1.10, -0.50), (-0.7, 0.8, -0.6), .09, .28), ((0.42, 1.12, -0.46), (0.8, 0.8, -0.5), .09, .26)]


def gem(p, n, r, h, S):
    n = unit(A(*n)); M = np.stack([unit(np.cross(n, A(0.2, 0.1, 1))), n, unit(np.cross(unit(np.cross(n, A(0.2, 0.1, 1))), n))], 1); p = A(*p)
    def f(P): q = (P / S - p) @ M; a = np.arctan2(q[:, 0], q[:, 2]); s = np.pi / 3; k = np.cos((a % s) - s / 2) * np.hypot(q[:, 0], q[:, 2]); return S * 0.7 * np.maximum(np.maximum(k - r * (0.8 + 0.25 * np.clip(q[:, 1] / h, 0, 1)), k * 0.75 + (q[:, 1] - h) * 0.6), -0.12 - q[:, 1])
    return F(f, (p - h * 1.2) * S, (p + h * 1.2) * S)


def horn(S):
    pts = [A(0, 1.12, 0.52), A(0, 1.32, 0.86), A(0, 1.66, 1.10), A(0, 1.98, 1.08)]; t = pts[-1]; return melt(0.05 * S, limb([p * S for p in pts], [0.19 * S, 0.125 * S, 0.085 * S, 0.05 * S], n=10), *[limb([(t - A(0, 0.10, 0)) * S, (t + A(s * 0.16, 0.08, 0.02)) * S, (t + A(s * 0.24, 0.24, 0.0)) * S], [0.055 * S, 0.045 * S, 0.010 * S], n=5) for s in (1, -1)], limb([A(0, 1.46, 0.96) * S, A(0, 1.56, 0.76) * S], [0.07 * S, 0.012 * S], n=3))


def spade():
    """a digging claw: a broad scoop with three nails"""
    return melt(0.06, ball((0, 0.0, 0.34), (0.30, 0.20, 0.36)), *[limb([(x, -0.02, 0.52), (x * 1.25, -0.02, 0.84), (x * 1.2, -0.12 + 0.04 * (x == 0), 1.10 + 0.06 * (x == 0))], [0.105, 0.09, 0.012], n=6) for x in (-0.20, 0.0, 0.20)])
def thumb(): return limb([(0.02, 0.10, 0.30), (0.02, 0.30, 0.52), (0, 0.24, 0.82)], [0.11, 0.10, 0.010], n=7)


def extra(w, k, p, S):
    w.blob('gems', C.many([gem(*g, S) for g in GEM]), 'root', k(230, 150), 0.026 * S, sym=False, tex=0.8, mark=(0.25, 0, 0.3, 0)); w.blob('horn', horn(S), 'root', k(220, 150), 0.030 * S, tex=0.9)


INDIGO, DEEP, LILAC, CYAN, MINT = 0x4A48B8, 0x2A2478, 0x9A98FF, 0x3AE8F0, 0xE8FFF4
def dress(c, w):
    S = KIND.size; b = c.on('gems'); P, N = c.field_of(b, 'gems'); y = P[:, 1] / S; b.fill(0x1FA8D0); b.lay(CYAN, ss(1.30, 1.55, y)); b.lay(MINT, (np.sin(np.arctan2(N[:, 0], N[:, 2]) * 3 + 1) > 0.35) * 0.75); b.lay(0x2A5AC0, ss(1.28, 1.14, y) * 0.8); c.glow(b, ss(1.15, 1.6, y) * 0.75); b.done()
    b = c.on('horn'); P, N = c.field_of(b, 'horn'); y = P[:, 1] / S; cv = cavity(w.field['horn'], P, N, 0.04 * S); b.fill(LILAC); b.lay(0xD8D4FF, ss(0.4, 0.8, N[:, 1])); b.lay(INDIGO, ss(1.42, 1.22, y)); b.lay(DEEP, ss(-0.1, -0.6, N[:, 1]) * 0.7); b.lay(CYAN, ss(2.02, 2.10, y)); c.glow(b, ss(2.0, 2.12, y) * 0.8); b.lay(DEEP, ss(0.2, 0.5, cv)); b.done()
    b = c.on('shell'); P, N = c.field_of(b, 'shell'); q = P / S - A(0, 0.8 + KIND.high, -0.06); up = N[:, 1] > 0; b.lay(DEEP, (1 - ss(0.014, 0.026, np.abs(q[:, 0]))) * up * (q[:, 2] < 0.35)); b.lay(DEEP, (1 - ss(0.014, 0.026, np.abs(q[:, 2] - 0.35 + 0.35 * q[:, 0] ** 2))) * up)
    for s in (1, -1):
        for x, z, r in ((0.40, 0.10, .06), (0.62, -0.08, .05), (0.70, -0.32, .042), (0.55, -0.55, .036)): d = np.hypot(q[:, 0] - s * x, q[:, 2] - z); b.lay(DEEP, (1 - ss(r + 0.012, r + 0.022, d)) * up); m = (1 - ss(r - 0.008, r, d)) * up; b.lay(CYAN, m); c.glow(b, m * 0.8)
    b.done(); b = c.on('body'); P = b.P / S; m = (1 - ss(0.05, 0.07, np.hypot(np.abs(P[:, 0]) - 0.50, P[:, 1] - 0.56 - KIND.high))) * (P[:, 2] > 0.3); b.lay(CYAN, m); c.glow(b, m * 0.7); b.done()


KIND = C.Kind('crawler', size=0.72, cl=1.18, cr=1.18, stalk=0.16, er=0.21, thick=1.15, high=0.0, mouth='scowl', mark='none', tris=0.84, extra=extra, dress=dress, palm=spade, finger=thumb,
              shell=INDIGO, shell2=DEEP, shell3=LILAC, belly=0xC8C0F8, claw=0x6A68D8, claw2=0x34309A, tip=0xF4F0FF, legc=0x4A48B0, legc2=0x282270, iris=0x20C8D8)
def bones(): return C.bones(KIND)
def build(lod): return C.build(KIND, lod)
def paint(w, ao, size=2048): return C.paint(w, ao, size)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.25
VIEW = dict(at=(0, 0.68, 0.1), span=3.2)
STRIP = dict(at=(0, 0.66, 0.1), span=3.6)
