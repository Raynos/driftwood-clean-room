"""kelp.py: the Kelp Stalker: a leafy sea-dragon with a moray's temper. It hangs on its tail among the weed, eyes shut, being
weed. Then it is not weed."""
import numpy as np

import fishes as Z
from kit import ss, fin, sheet, unit, line
from sdf import A

LEAF = [(0.52, 1, 0.34, 0.5), (0.26, -1, 0.30, 0.2), (0.12, 1, 0.40, -0.2), (-0.14, -1, 0.34, -0.3), (-0.34, 1, 0.36, -0.4), (-0.56, -1, 0.28, -0.5), (-0.74, 1, 0.28, -0.7)]
def lbones(K):
    near = lambda z: 'head' if z > K.neck else 'root' if z > K.spine[0] else [f't{i + 1}' for i in range(K.tails) if z <= K.spine[i]][-1]; o = []
    for i, (z, s, l, d) in enumerate(LEAF): w, h, y = K.at(z); o.append((f'l{i}', near(z), (0, y + s * h * 0.8, z)))
    return o


def leaf(q, up, l, w, k):
    """a frond on a stalk, wavy at the edge"""
    up = unit(up); side = A(1, 0, 0); ac = np.cross(up, side)
    def S_(u, v): e = u * 2 - 1; wd = w * np.maximum(0.05, np.sin(np.pi * np.clip((v - 0.12) / 0.88, 0, 1)) ** 0.7) * (1 + 0.16 * np.sin(v * 22)); return q + up * (l * v)[:, None] + ac * (e * wd)[:, None] + side * (0.05 * np.sin(v * 9) * np.abs(e) + 0.03 * np.sin(v * 5))[:, None]
    return sheet(S_, k(8, 6), 5)


def extra(w, k):
    for i, (z, s, l, d) in enumerate(LEAF): wd, h, y = KIND.at(z); q = leaf(A(0, y + s * h * 0.8, z), A(0, s, d - 0.35), l, 0.13, k); w.grid(f'leaf{i}', q, w.bone(q.P, f'l{i}'), 'leaf', (70, 130), ink=0, mark=(0, 0.15, 0, 0))


def dress(c, w):
    b = c.on('leaf'); u, v = b.u, b.v; e = np.abs(u * 2 - 1); b.fill(0x5FA82E); b.lay(0xB8E04A, ss(0.35, 0.9, v)); b.lay(0xF0B838, ss(0.80, 0.86, v)); b.lay(0x2E6E3A, 1 - ss(0.06, 0.14, e)); b.lay(0x2E6E3A, (1 - ss(0.04, 0.10, np.abs(((v * 7 - e * 0.8) % 1) - 0.5))) * 0.55); b.lay(Z.INK, np.maximum(ss(0.86, 0.94, e), ss(0.965, 0.985, v))); b.done()


def pattern(b, P, N, n):
    x, y, z = P.T; q = np.abs(((z * 6.5 + 0.12 * np.sin(n * 6)) % 1) - 0.5); b.lay(0x2E6A34, ss(0.16, 0.12, q) * (n > -0.2) * (z < 0.60) * 0.9); b.lay(0xF6E07A, (1 - ss(0.016, 0.022, np.hypot(((z * 6.5) % 1 - 0.0) / 6.5 * 1.0 - 0.0, (n - 0.35) * 0.10))) * (z < 0.6)); b.lay(0xF6E07A, (1 - ss(0.05, 0.10, np.abs(n + 0.16))) * (z < 0.66) * 0.8)


def more(o, g, t):
    import math
    for i, (z, s, l, d) in enumerate(LEAF): o[f'l{i}'] = (s * (g('leaf') + 9 * math.sin(6.283 * (t / 2.4 + i * 0.17))), 0, 9 * math.sin(6.283 * (t / 2.4 + i * 0.23)))


KIND = Z.Kind('kelp', long=1.9, tails=5, Z=[-1.12, -0.86, -0.50, -0.10, 0.28, 0.52, 0.70, 0.90, 1.08], W=[0.018, 0.050, 0.085, 0.125, 0.130, 0.105, 0.130, 0.080, 0.050], H=[0.026, 0.072, 0.120, 0.185, 0.195, 0.145, 0.165, 0.085, 0.050], Y=[0.0, 0.0, 0.0, 0.0, 0.0, 0.02, 0.05, 0.03, 0.02],
              jaw=(0.66, -0.015), slope=0.06, neck=0.46, spine=[-0.10, -0.32, -0.54, -0.76, -0.96], eye=((0.098, 0.115, 0.740), 0.060, (0.74, 0.10, 0.62)), pattern=pattern, line=-0.36, h=0.026, brow=1.4, out=0.8, gills=(0.10,),
              teeth=[(0.80, 1, 0.050, 0.016), (0.88, 1, 0.060, 0.016), (0.96, 1, 0.050, 0.015), (1.03, 1, 0.070, 0.016), (0.84, 0, 0.050, 0.016), (0.92, 0, 0.060, 0.016), (0.995, 0, 0.055, 0.015)],
              pec=((0.115, -0.06, 0.30), (0.110, -0.10, 0.20), [(0.30, -0.02, 0.20), (0.34, -0.12, 0.12), (0.28, -0.20, 0.10), (0.20, -0.20, 0.13)]), pecbone='root', pectex=(70, 60),
              fins={'mane': ([(0.16, 0.74), (0.18, 0.60), (0.14, 0.44)], [(0.34, 0.74), (0.46, 0.60), (0.44, 0.46), (0.34, 0.34), (0.22, 0.30)], 5, (90, 70)), 'tailf': ([(0.03, -1.08), (-0.03, -1.08)], [(0.20, -1.30), (0.10, -1.42), (-0.04, -1.40), (-0.18, -1.26)], 5, (80, 80))}, dip=0.34,
              extra=extra, dress=dress, bones=lbones, more=more, back=0x6E9A2C, back2=0x3F7236, belly=0xF0D870, belly2=0xC8A848, fin=0x8CC63A, fin2=0x3E7A34, tip=0xF0B838, iris=0xFFB81E, eyeopt=dict(size=0.70, slit=0.7), gum=0xC83A5E)
def bones(): return Z.bones(KIND)
def build(lod): return Z.build(KIND, lod)
def paint(w, ao, size=2048): return Z.paint(w, ao, size)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.25
VIEW = dict(at=(0, 0.05, -0.1), span=3.2)
STRIP = dict(at=(0, 0.05, 0.0), span=3.6)
