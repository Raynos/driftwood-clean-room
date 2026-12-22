"""puffer.py: the Pufferpop: a round yellow worrier with a pout. When it is frightened it gets big; it is always frightened."""
import numpy as np

import fishes as Z
from kit import ss, tube, unit
from sdf import A, limb

r_ = np.random.default_rng(2); SP = []
for i in range(60):                                                                                 # evenly over the ball, none on the face
    y = 1 - 2 * (i + 0.5) / 30 if i < 30 else 9; a = i * 2.39996
    if y > 1.1 or len(SP) >= 20: continue
    d = A(np.cos(a) * np.sqrt(1 - y * y), y, np.sin(a) * np.sqrt(1 - y * y))
    if d[2] > 0.62 or d[2] < -0.80 or (abs(d[0]) > 0.86 and abs(d[1]) < 0.35): continue
    SP.append(d)


def foot(K, d):
    t = 0.0
    for t in np.linspace(0.1, 0.6, 60):
        p = d * t; w, h, y = K.at(p[2])
        if (p[0] / w) ** 2 + ((p[1] - y) / h) ** 2 > 1: break
    return d * (t - 0.02)


def sbones(K): return [('puff', 'root', (0, 0, 0))] + [(f's{i}', 'root', tuple(foot(K, d))) for i, d in enumerate(SP)]
def extra(w, k):
    for i, d in enumerate(SP): p = foot(KIND, d); q = tube([p, p + d * 0.10, p + d * 0.20], [0.030, 0.020, 0.003], C=k(5, 4), R=k(3, 2), up=(0.1, 0.2, 1)); w.grid(f'spine{i}', q, w.bone(q.P, f's{i}'), 'spine', (30, 40), ink=0.7)


def dress(c, w):
    b = c.on('spine'); b.fill(0xFFF6E0); b.lay(0xFF8A2E, ss(0.45, 0.0, b.v)); b.lay(0xE8402E, ss(0.80, 0.86, b.v)); b.done(); b = c.on('skin'); x, y, z = b.P.T; n = np.hypot(x, (y + 0.05) * 1.0); lip = (z > 0.40) * (n < 0.135); b.lay(0xFF7A6A, lip * 1.0); b.lay(0xFFB0A0, lip * (y > 0.0) * 0.7); b.lay(0x5A1438, (z > 0.44) * (1 - ss(0.046, 0.056, np.hypot(x, (y + 0.05) * 1.6)))); b.lay(0xFF9A7A, (1 - ss(0.05, 0.075, np.hypot(np.abs(x) - 0.27, y + 0.09))) * (z > 0.1) * 0.8); b.done()


def pattern(b, P, N, n):
    x, y, z = P.T
    for a, e, r in ((0.6, 0.9, .07), (2.2, 0.8, .085), (3.6, 0.95, .06), (4.9, 0.8, .08), (1.4, 1.25, .06), (5.7, 1.1, .055), (3.0, 0.45, .06), (0.0, 0.5, .05)): d = A(np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)); q = np.linalg.norm(unit(P) - d, axis=1); b.lay(0xE8762A, 1 - ss(r * 2.6, r * 2.6 + 0.02, q)); b.lay(0xFFB03A, 1 - ss(r * 1.5, r * 1.5 + 0.02, q))


def more(o, g, t):
    o['puff'] = (g('puff') * 90, 0, 0)
    for i, d in enumerate(SP): ax = unit(np.cross(A(0, 0, -1), d) + 1e-6); from anim import about; o[f's{i}'] = about(ax, -62 * (1 - g('spike')) * float(np.linalg.norm(np.cross(A(0, 0, -1), d))))


KIND = Z.Kind('puffer', long=0.95, fat=2.0, Z=[-0.44, -0.37, -0.22, 0.0, 0.22, 0.37, 0.45, 0.49], W=[0.055, 0.110, 0.300, 0.365, 0.330, 0.200, 0.115, 0.050], H=[0.060, 0.110, 0.300, 0.370, 0.330, 0.195, 0.095, 0.040], Y=[0.02, 0.01, 0.0, 0.0, -0.01, -0.03, -0.05, -0.05],
              jaw=(0.40, -0.05), slope=0.0, neck=0.30, spine=[-0.24, -0.34, -0.40], eye=((0.215, 0.115, 0.270), 0.115, (0.62, 0.06, 0.78)), pattern=pattern, line=-0.12, h=0.028, brow=0, gills=(),
              teeth=(), pec=((0.35, -0.02, 0.02), (0.34, -0.12, -0.02), [(0.52, 0.10, -0.08), (0.60, 0.0, -0.12), (0.58, -0.12, -0.12), (0.48, -0.20, -0.08)]), pectex=(80, 70),
              fins={'dorsal': ([(0.33, -0.14), (0.24, -0.26)], [(0.50, -0.22), (0.50, -0.34), (0.38, -0.40), (0.24, -0.38)], 4, (70, 60)), 'tailf': ([(0.06, -0.42), (0.02, -0.44), (-0.03, -0.42)], [(0.22, -0.64), (0.12, -0.72), (0.0, -0.73), (-0.12, -0.71), (-0.20, -0.62)], 5, (90, 80))},
              extra=extra, dress=dress, bones=sbones, more=more, back=0xFFC828, back2=0xF09A20, belly=0xFFFBE8, belly2=0xE0CCF0, fin=0xFF9A3A, fin2=0xE0602A, tip=0xFFE07A, iris=0x3A9AE8, lidc=0xFFC828, eyeopt=dict(size=0.70), tris=0.85)
def bones(): return Z.bones(KIND)
def build(lod): return Z.build(KIND, lod)
def paint(w, ao, size=2048): return Z.paint(w, ao, size)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.2
VIEW = dict(at=(0, 0.0, -0.05), span=1.7)
STRIP = dict(at=(0, 0.0, -0.05), span=1.9)
