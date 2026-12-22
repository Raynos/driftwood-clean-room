"""sandcrab.py: the Sand Scuttler, the first thing a player ever fights: a cheeky beach thief with its fists up, a starfish
stuck on its shell like a badge it gave itself. crabs.py builds it."""
import numpy as np

import crabs as C
from kit import ss, unit
from sdf import A, F, ball, limb, melt, rot, cavity

SC = A(-0.47, 1.40, 0.10)
def star(S):
    M = rot(12, 0, 34) @ rot(0, 20, 0); c = SC * S
    def f(P):
        q = (P - c) @ M / S; a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2]); k = (a / (2 * np.pi / 5)) % 1 - 0.5; R = 0.155 + 0.155 * np.cos(k * 2 * np.pi); R = 0.11 + 0.27 * (1 - np.abs(np.sin(k * np.pi))) ** 1.15; return S * 0.6 * np.maximum(r - R, np.abs(q[:, 1]) - 0.075 * np.clip(1.15 - r / (R + 0.05), 0.1, 1))
    g = F(f, c - 0.48 * S, c + 0.48 * S); return F(lambda P: g.f(P) - 0.018 * S, g.lo, g.hi), M


def extra(w, k, p, S): f, w.starM = star(S); w.blob('star', f, 'root', k(170, 90), 0.022 * S, sym=False, tex=1.1)


def dress(c, w):
    S = w.K.size; b = c.on('star'); P, N = c.field_of(b, 'star'); q = (P - SC * S) @ w.starM / S; a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2]); k = np.abs((a / (2 * np.pi / 5)) % 1 - 0.5); b.fill(0x38C2C8); b.lay(0x1A7E9C, ss(0.10, 0.22, k) * 0.7); b.lay(0xD8FFF0, (1 - ss(0.016, 0.026, np.hypot((k * r) * 1.3, ((r * 13) % 1 - 0.5) / 13))) * (r < 0.32)); b.done()


KIND = C.Kind('sandcrab', size=0.50, cl=1.02, cr=1.18, stalk=0.50, er=0.245, extra=extra, dress=dress)
def bones(): return C.bones(KIND)
def build(lod): return C.build(KIND, lod)
def paint(w, ao, size=1024): return C.paint(w, ao, size)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.2
VIEW = dict(at=(0, 0.40, 0.05), span=2.2)
STRIP = dict(at=(0, 0.42, 0.1), span=2.3)
