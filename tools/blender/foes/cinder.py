"""cinder.py: the Cinder Crab: a lump of coal with somebody in it: Cindermaw's own brood, one small chimney already smoking."""
import numpy as np

import crabs as C
import tyrant as T
from kit import ss, unit
from mesh import Piece
from sdf import A, F, limb, melt, rot, cavity

VC, VM = A(0.10, 1.26, -0.22), rot(-14, 0, -10)
def vent(S):
    f = lambda P: (lambda q: S * 0.7 * np.maximum(np.maximum(np.hypot(q[:, 0], q[:, 2]) - 0.17 - 0.20 * np.clip(1 - q[:, 1] / 0.42, 0, 1.3) ** 1.5 - 0.02 * np.cos(np.arctan2(q[:, 0], q[:, 2]) * 5), np.abs(q[:, 1] - 0.15) - 0.29), 0.115 - np.hypot(np.hypot(q[:, 0], q[:, 2]), np.minimum(q[:, 1] - 0.36, 0))))((P / S - VC) @ VM); g = F(f, (VC - 0.6) * S, (VC + 0.6) * S)
    d = lambda x, y, z, dx, dy, dz, r: limb([(A(x, y, z) - 0.08 * unit(A(dx, dy, dz))) * S, (A(x, y, z) + 0.26 * unit(A(dx, dy, dz))) * S], [r * S, 0.02 * S], n=3); return C.many([g, d(-0.42, 1.18, -0.10, -0.6, 1, 0, 0.15), d(-0.30, 1.16, -0.48, -0.3, 0.8, -0.7, 0.13), d(0.56, 1.10, 0.06, 0.8, 0.8, 0.1, 0.13), d(-0.72, 1.00, -0.24, -1, 0.7, -0.2, 0.11)])


def extra(w, k, p, S):
    w.blob('vent', vent(S), 'root', k(300, 160), 0.028 * S, sym=False, tex=1.0); n = k(8, 6); a = np.arange(n) / n * 2 * np.pi; q = Piece(np.array([[(VC + VM @ A(np.sin(i) * r, 0.36, np.cos(i) * r)) * S for i in a] for r in (0.125, 0.004)])); w.grid('pool', q, w.bone(q.P, 'root'), size=(40, 24), ink=0, mark=(0.6, 0, 0, 0))


def dress(c, w):
    S = KIND.size; b = c.on('vent'); P, N = c.field_of(b, 'vent'); cv = cavity(w.field['vent'], P, N, 0.04 * S); T.rock(b, N, cv); q = (P / S - VC) @ VM; r = np.hypot(q[:, 0], q[:, 2]); m = (r < 0.13) & (q[:, 1] > 0.2) & (q[:, 1] < 0.46); b.lay(T.HOT, m * 1.0); c.glow(b, m * 0.8); b.lay(T.HOT, ss(0.40, 0.44, q[:, 1]) * (r < 0.3) * 0.9); b.done()
    b = c.on('pool'); b.fill(T.FIRE); b.lay(T.WHITE, ss(0.4, 0.6, b.v)); c.glow(b, 1.0 + 0 * b.v); b.done(); T.coal(c, w, KIND, n=42)


KIND = C.Kind('cinder', size=0.66, cl=1.30, cr=1.02, stalk=0.34, er=0.225, thick=1.15, high=0.02, mouth='scowl', mark='none', tris=0.92, extra=extra, dress=dress,
              shell=T.ROCK, shell2=0x8E1E38, shell3=T.ROCK3, belly=0xFF7A3A, claw=T.ROCK, claw2=T.ROCK2, tip=T.FIRE, legc=0x5E3C62, legc2=0x33203E, iris=0xFFB020)
def bones(): return C.bones(KIND)
def build(lod): return C.build(KIND, lod)
def paint(w, ao, size=2048): return C.paint(w, ao, size)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.25
VIEW = dict(at=(0, 0.58, 0.05), span=3.0)
STRIP = dict(at=(0, 0.60, 0.1), span=3.3)
