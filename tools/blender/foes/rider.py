"""rider.py: the Gale-Rider, The Storm That Hunts: a sea eagle the size of a boat with a thunderhead for a mane, lightning drawn
on its wings, and two long streamers of it for a tail."""
import numpy as np

import birds as B
from kit import ss, unit, line, sheet
from sdf import A, F, ball, melt, cavity

r_ = np.random.default_rng(8)
PUFF = [(A(np.sin(a) * 0.215, 0.13 + np.cos(a) * 0.20 + 0.03 * j, 0.30 + 0.085 * np.cos(a) - 0.13 * j), 0.100 + 0.030 * r_.random()) for j in (0, 1) for a in (np.arange(8) + 0.5 * j) / 8 * 2 * np.pi]


def mane(S): return melt(0.045 * S, *[ball(p * S, w * S) for p, w in PUFF])


def xbones(K):
    S = K.size; o = []
    for s, n in ((1, 'L'), (-1, 'R')): o += [('s1' + n, 'tail', (s * 0.10 * S, 0.03 * S, -0.62 * S)), ('s2' + n, 's1' + n, (s * 0.20 * S, 0.03 * S, -1.05 * S)), ('s3' + n, 's2' + n, (s * 0.28 * S, 0.03 * S, -1.45 * S))]
    return o


def extra(w, k, p, S):
    w.blob('mane', mane(S), lambda P: line(w.sk, P, ['root', 'neck'], 0.08 * S), k(620, 320), 0.032 * S, sym=False, tex=1.0)
    for s, n in ((1, 'L'), (-1, 'R')):
        def S_(u, v, s=s): zz = np.interp(v * 7 % 2, [0, 1, 2], [-1, 1, -1]) * 0.055 * (0.4 + v); wd = 0.075 * (1 - v ** 2.5) + 0.004; return np.stack([s * (0.07 + 0.22 * v) + zz + (u - 0.5) * 2 * wd, 0.03 + 0 * u, -0.50 - 1.45 * v + (u - 0.5) * 0.05], 1) * S
        q = sheet(S_, k(16, 12), 3); w.grid('stream' + n, q, line(w.sk, q.P, ['tail', 's1' + n, 's2' + n, 's3' + n], 0.10 * S), 'stream', (40, 230), ink=0, mark=(0.35, 0.1, 0, 0))


CLOUD, MAUVE, BOLT, WHITE = 0xF4F2FF, 0xA4A0E4, 0x6AE8FF, 0xFFFFFF
def dress(c, w):
    S = KIND.size; b = c.on('mane'); P, N = c.field_of(b, 'mane'); cv = cavity(w.field['mane'], P, N, 0.05 * S); b.fill(CLOUD); b.lay(MAUVE, ss(0.10, -0.15, N[:, 1] + 0.3 * N[:, 2])); b.lay(0x6A62C0, ss(-0.45, -0.7, N[:, 1])); b.lay(0x7A74D0, ss(0.22, 0.45, cv) * 0.9); b.done()
    b = c.on('stream'); e = np.abs(b.u * 2 - 1); b.fill(BOLT); b.lay(WHITE, ss(0.55, 0.40, e)); b.lay(0x2A4AC8, ss(0.74, 0.86, e)); b.lay(0x2A4AC8, ss(0.10, 0.0, b.v)); c.glow(b, ss(0.9, 0.6, e)); b.done()


def bolts(c, b, u, v):
    """lightning across each wing"""
    for u0, d in ((0.18, 0.16), (0.46, 0.18)): z = u0 + d * v + 0.035 * np.interp(v * 5 % 2, [0, 1, 2], [-1, 1, -1]); q = np.abs(u - z); m = (v > 0.12) & (v < 0.86); b.lay(0x1E2A7A, (1 - ss(0.026, 0.030, q)) * m); b.lay(BOLT, (1 - ss(0.017, 0.021, q)) * m); b.lay(WHITE, (1 - ss(0.006, 0.010, q)) * m); c.glow(b, (1 - ss(0.017, 0.022, q)) * m)


def more(o, g, t):
    for s, n in ((1, 'L'), (-1, 'R')): o['s1' + n] = (g('str'), 0, s * g('strR')); o['s2' + n] = (g('str'), 0, 0); o['s3' + n] = (g('str'), 0, 0)


KIND = B.Kind('rider', size=2.15, span=1.02, chord=1.10, tail=0.95, crest=1.5, tris=2.1, square=420, atlas=1024, wounds=1, shine=1.0, dip=0.26, extra=extra, dress=dress, bones=xbones, more=more, wingpaint=bolts, wingtex=(330, 170),
              back=0x3E56C0, back2=0x22307E, front=0xE4E8FF, front2=0x8E98E0, bar=0x6A8CF0, tip=0x8AF0FF, hot=0xFFFFFF, brow=0x2A3A94, beak=0xFFC22E, beak2=0xD07A1E, beak3=0xFFF0A0, iris=0x30E0FF, ink=0x161A4A)
def bones(): return B.bones(KIND)
def build(lod): return B.build(KIND, lod)
def paint(w, ao, size=2048): return B.paint(w, ao, size)


ATLAS = 1024; ATLAS_PHONE = 768; REACH = 0.5
VIEW = dict(at=(0, 0.1, -0.4), span=7.6)
STRIP = dict(at=(0, 0.1, -0.3), span=8.6)
