"""shark.py: the Tigerfin: a tiger shark in a tiger's coat: teal, orange-finned, a notch out of its sail, and a grin that goes
all the way round. It circles; it is counting."""
import fishes as Z
from kit import ss
import numpy as np


def pattern(b, P, N, n):
    x, y, z = P.T; q = (z * 4.4 + 0.25 * np.sin(n * 5)) % 1; w = 0.20 * ss(-0.25, 0.45, n); b.lay(0x16324E, ss(w, w - 0.05, np.abs(q - 0.5)) * (z < 0.42) * (z > -1.35) * ss(-0.24, -0.14, n)); b.lay(0xFF9A3A, (1 - ss(0.010, 0.020, np.abs(n - KIND.line - 0.05 * np.sin(z * 14 / KIND.long)))) * 0.0)
    for k in (0.0, 0.05, 0.10): b.lay(0xFFB0A0, (1 - ss(0.008, 0.016, np.abs(z - 0.70 - k + 0.35 * (n - 0.3)))) * (n > 0.18) * (n < 0.5) * (x > 0) * 0.9)          # an old scar


T = [(z, 1, 0.090, 0.040) for z in (0.82, 0.95, 1.08, 1.20, 1.30, 1.385, 1.44)] + [(z, 0, 0.055, 0.032) for z in (0.885, 1.015, 1.14, 1.25, 1.345, 1.42)]
KIND = Z.Kind('shark', long=2.6, Z=[-1.42, -1.05, -0.55, 0.0, 0.50, 0.95, 1.28, 1.46], W=[0.035, 0.075, 0.195, 0.360, 0.420, 0.390, 0.275, 0.080], H=[0.055, 0.100, 0.230, 0.420, 0.450, 0.370, 0.225, 0.070], Y=[0.03, 0.02, 0.0, 0.0, 0.0, 0.02, 0.05, 0.07],
              jaw=(0.72, -0.10), slope=0.16, neck=0.48, spine=[-0.10, -0.60, -1.05], eye=((0.318, 0.150, 1.010), 0.125, (0.78, 0.02, 0.62)), pattern=pattern, line=-0.22, h=0.042, brow=1.5, out=0.7, gills=(0.055, 0.080, 0.105),
              teeth=T, pec=((0.30, -0.14, 0.42), (0.27, -0.20, 0.08), [(0.80, -0.30, 0.10), (0.92, -0.36, -0.16), (0.74, -0.33, -0.18), (0.52, -0.28, -0.08)]), pectex=(110, 90),
              fins={'dorsal': ([(0.38, 0.26), (0.36, 0.02), (0.30, -0.22)], [(0.78, 0.10), (1.10, -0.22), (1.08, -0.42), (0.74, -0.32), (0.46, -0.38)], 6, (130, 110)), 'tailf': ([(0.08, -1.36), (0.03, -1.42), (-0.02, -1.38)], [(0.40, -1.70), (0.72, -1.98), (0.56, -1.92), (0.12, -1.62), (-0.24, -1.76), (-0.38, -1.78)], 6, (130, 130)), 'anal': ([(-0.20, -0.60), (-0.12, -0.84)], [(-0.36, -0.78), (-0.42, -0.94), (-0.20, -0.96)], 4, (60, 50)), 'back2': ([(0.17, -0.74), (0.10, -0.94)], [(0.32, -0.92), (0.30, -1.04), (0.14, -1.04)], 4, (50, 50))},
              back=0x2F8FA8, back2=0x1E5F86, belly=0xF6F8FF, belly2=0xB8CCF0, fin=0x2F8FA8, fin2=0x1E5478, tip=0xFF8A2A, iris=0xFFC02A, eyeopt=dict(size=0.62, slit=0.55), tris=1.15)
def bones(): return Z.bones(KIND)
def build(lod): return Z.build(KIND, lod)
def paint(w, ao, size=2048): return Z.paint(w, ao, size)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.4
VIEW = dict(at=(0, 0.08, -0.2), span=4.4)
STRIP = dict(at=(0, 0.08, -0.15), span=4.8)
