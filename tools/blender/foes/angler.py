"""angler.py: the Trench Angler: Old Hunger's nephew: a round head that is nearly all lid, needles for teeth, a sulk, and a
lantern on a rod that it is very proud of."""
import numpy as np

import fishes as Z
import stalker as T
from kit import ss, tube, line, globe
from sdf import A


GL = 0x6AF0E0
def pattern(b, P, N, n):
    x, y, z = P.T; r = np.random.default_rng(5)
    for _ in range(16): z0, n0, k = r.uniform(-0.70, 0.25), r.uniform(-0.05, 0.75), r.uniform(0.020, 0.042); d = np.hypot(z - z0, (n - n0) * 0.42); b.lay(0x2A1A66, 1 - ss(k + 0.010, k + 0.018, d)); b.lay(GL, 1 - ss(k * 0.62 - 0.006, k * 0.62, d))
    b.lay(0xB890F0, (1 - ss(0.018, 0.034, np.abs(n + 0.10 + 0.10 * np.sin(z * 9)))) * (z < 0.10) * 0.8)


TE = [(z, 1, l, 0.026) for z, l in ((0.26, 0.10), (0.38, 0.17), (0.50, 0.12), (0.61, 0.20), (0.70, 0.13), (0.765, 0.12), (0.815, 0.20), (0.848, 0.13))] + [(z, 0, l, 0.027) for z, l in ((0.32, 0.14), (0.44, 0.20), (0.56, 0.15), (0.66, 0.24), (0.74, 0.14), (0.79, 0.17), (0.834, 0.13), (0.857, 0.21))]
ROD = [([A(0, 0.55, 0.34), A(0, 0.86, 0.38), A(0, 1.02, 0.74), A(0, 0.76, 1.08)], 0.115)]
class _S: size = 1.0
def lb(K): return [(n, 'head' if p == 'root' else p, q) for n, p, q in T.lbones(_S, ROD)(None)]
def extra(w, k): T.lbuild(w, k, 1.0, ROD)
def dress(c, w):
    T.lpaint(c, 0x4A34A0, 0x2A1A66, 0x4AF0D8)


KIND = Z.Kind('angler', long=1.7, Z=[-0.86, -0.62, -0.34, -0.02, 0.32, 0.62, 0.80, 0.86], W=[0.035, 0.085, 0.260, 0.470, 0.540, 0.450, 0.270, 0.080], H=[0.055, 0.110, 0.300, 0.520, 0.590, 0.500, 0.320, 0.100], Y=[0.04, 0.03, 0.0, 0.0, 0.0, -0.04, -0.09, -0.12],
              jaw=(0.12, -0.12), slope=0.10, neck=0.02, spine=[-0.30, -0.50, -0.70], eye=((0.300, 0.300, 0.560), 0.120, (0.55, 0.05, 0.82)), pattern=pattern, line=-0.42, h=0.040, brow=1.25, out=1.0, gills=(0.04, 0.07),
              teeth=TE, pec=((0.45, -0.10, 0.0), (0.42, -0.20, -0.12), [(0.76, 0.02, -0.16), (0.86, -0.12, -0.26), (0.78, -0.27, -0.27), (0.62, -0.34, -0.20)]), dip=0.26, bones=lb, extra=extra, dress=dress, more=T.lmore(1),
              fins={'dorsal': ([(0.50, 0.06), (0.38, -0.22), (0.16, -0.50)], [(0.72, -0.10), (0.74, -0.26), (0.62, -0.40), (0.48, -0.52), (0.28, -0.66)], 5, (120, 70)), 'tailf': ([(0.09, -0.82), (0.04, -0.86), (-0.02, -0.82)], [(0.40, -1.06), (0.26, -1.18), (0.06, -1.20), (-0.14, -1.16), (-0.28, -1.02)], 5, (100, 100)), 'anal': ([(-0.32, -0.28), (-0.12, -0.54)], [(-0.52, -0.42), (-0.46, -0.58), (-0.24, -0.70)], 4, (70, 50))},
              back=0x5A3EB8, back2=0x38227E, belly=0x9A78E8, belly2=0x6A4AC0, fin=0x8A5AE8, fin2=0x4A2E9A, tip=0x4AE0D8, iris=0x3AF0D0, eyeopt=dict(size=0.62, slit=0.0), throat=0x1E0830, gum=0xC83A8E, tris=1.2)
def bones(): return Z.bones(KIND)
def build(lod): return Z.build(KIND, lod)
def paint(w, ao, size=2048): return Z.paint(w, ao, size)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.35
VIEW = dict(at=(0, 0.15, 0.0), span=3.0)
STRIP = dict(at=(0, 0.15, 0.05), span=3.4)
