"""abyss.py: the Abyss Jelly: a lady of the drowned court: a black-violet gown of a bell with constellations sewn in it, a coral
crown, a collar of lit pearls, and under the hem far too many arms. She is asleep on her feet, until she is not.
Origin: the middle of her (the sim's), the hem a little below it. Bone `sq` as in puddlejelly.py."""
import numpy as np

import face
from kit import Foe, Rig, Paint, line, tube, sheet, globe, ss, unit
from mesh import Piece
from sdf import A, F, ball, limb, melt, cavity

NR, NS, Y0 = 4, 7, 0.22
E = A(0.240, 0.330 + Y0, 0.555)
def ribbon(i): return (i + 0.5) / NR * 2 * np.pi, 0.20
def strand(i): return i / NS * 2 * np.pi + 0.22, 0.60
def bones():
    b = [('root', None, (0, 0, 0)), ('sq', 'root', (0, 0, 0)), ('bell', 'root', (0, 0.15 + Y0, 0)), ('crown', 'bell', (0, 0.78 + Y0, 0)), ('lidL', 'bell', tuple(E)), ('lidR', 'bell', tuple(E * A(-1, 1, 1)))]
    for i in range(NR):
        a, r = ribbon(i)
        for j in range(3): b.append((f'r{i}{j}', 'bell' if j == 0 else f'r{i}{j - 1}', (np.sin(a) * r, Y0 - 0.02 - 0.38 * j, np.cos(a) * r)))
    for i in range(NS):
        a, r = strand(i)
        for j in range(3): b.append((f's{i}{j}', 'bell' if j == 0 else f's{i}{j - 1}', (np.sin(a) * r, Y0 - 0.02 - 0.36 * j, np.cos(a) * r)))
    return b


def inner(a, y): return np.interp(y, [-0.16, 0.0, 0.10, 0.2], [0.80, 0.62, 0.45, 0.0]) + 0.05 * np.cos(a * 7) * ss(0.2, -0.1, y)


def bell():
    """a gown: a round head, a waist, and a skirt that flares in seven folds"""
    def f(P):
        a = np.arctan2(P[:, 0], P[:, 2]); r = np.hypot(P[:, 0], P[:, 2]); y = P[:, 1] - Y0; R = np.interp(y, [-0.16, -0.06, 0.06, 0.16, 0.30, 0.50, 0.66, 0.76, 0.82], [0.90, 0.78, 0.65, 0.61, 0.655, 0.640, 0.515, 0.330, 0.0]) + 0.055 * np.cos(a * 7) * ss(0.22, -0.12, y)
        d = np.maximum((r - R) * 0.66, y - 0.80); hol = inner(a, y); return np.maximum(np.maximum(d, -0.13 - y + 0.025 * np.cos(a * 7)), np.where(y < 0.2, (hol - r) * 0.7, -1))
    return F(f, A(-1.0, Y0 - 0.22, -1.0), A(1.0, Y0 + 0.86, 1.0))


def crown():
    fs = [F(lambda P: np.hypot(np.hypot(P[:, 0], P[:, 2]) - 0.26, P[:, 1] - 0.735 - Y0) - 0.045, A(-.33, .68 + Y0, -.33), A(.33, .80 + Y0, .33))]
    for i in range(7):
        a = i / 7 * 2 * np.pi; o = A(np.sin(a), 0, np.cos(a)); h = 0.40 if i % 7 == 0 else 0.30 if i % 2 else 0.24; p = o * 0.26 + A(0, 0.74 + Y0, 0); q = o * 0.36 + A(0, 0.74 + Y0 + h, 0); fs.append(limb([p, (p + q) / 2 + o * 0.03, q], [0.044, 0.030, 0.008], n=5)); t = A(o[2], 0, -o[0]) * (1 if i % 2 else -1); m = (p + q) / 2 + o * 0.03; fs.append(limb([m, m + t * 0.06 + A(0, 0.10, 0)], [0.024, 0.008], n=3))
    return melt(0.02, *fs)


def build(lod):
    sk = Rig(bones()); w = Foe('abyss', sk, lod, 1024 if False else 512); k = w.k; w.blob('bell', bell(), 'bell', k(860, 520), 0.045, sym=False, tex=1.5, mark=(0.08, 0, 0.3, 0)); w.blob('crown', crown(), 'crown', k(400, 260), 0.024, sym=False, mark=(0, 0, 0.5, 0), tex=1.0)
    for s, n in ((1, 'L'), (-1, 'R')): face.eye(w, n, s, E * A(s, 1, 1), 0.125, (s * 0.36, -0.05, 0.93), 'bell', 'lid' + n, R=(7, 5), C=(12, 8))
    for i in range(7): a = (i + 0.5) / 7 * 2 * np.pi; q = globe(A(np.sin(a) * 0.630, 0.115 + Y0, np.cos(a) * 0.630), 0.052, k(5, 4), k(8, 6), (np.sin(a), 0, np.cos(a))); w.grid(f'pearl{i}', q, w.bone(q.P, 'bell'), 'pearl', (30, 30), ink=0.7, mark=(0.7, 0, 1, 0))
    for i in range(NR):
        a, r = ribbon(i); o, t = A(np.sin(a), 0, np.cos(a)), A(np.cos(a), 0, -np.sin(a))
        def S_(u, v, o=o, t=t, r=r, i=i): wd = 0.150 * (1 - 0.7 * v) * (1 + 0.25 * np.sin(v * 23 + i)); e = np.abs(u * 2 - 1); return o[None] * (r + 0.07 * np.sin(u * 9 + v * 15 + i) * e)[:, None] + t[None] * ((u - 0.5) * 2 * wd)[:, None] + A(0, 1, 0)[None] * (Y0 + 0.02 - 1.15 * v)[:, None]
        q = sheet(S_, k(14, 9), k(5, 3)); w.grid(f'ribbon{i}', q, line(sk, q.P, [f'r{i}{j}' for j in range(3)], 0.12), 'ribbon', (60, 220), ink=0, mark=(0.08, 0.2, 0, 0))
    for i in range(NS):
        a, r = strand(i); o = A(np.sin(a), 0, np.cos(a)) * r; L = 1.05 + 0.18 * (i % 2); q = tube([o + A(0, Y0, 0), o * 1.06 + A(0, Y0 - L * 0.4, 0), o * 1.02 + A(0, Y0 - L * 0.85, 0), o * 1.02 + A(0, Y0 - L * 0.92, 0), o * 1.02 + A(0, Y0 - L, 0)], [0.044, 0.026, 0.020, 0.060, 0.008], C=k(5, 4), R=k(9, 7), up=(0, 0, 1)); w.grid(f'strand{i}', q, line(sk, q.P, [f's{i}{j}' for j in range(3)], 0.12), 'strand', (30, 140), ink=0.7, mark=(0.3, 0.2, 0, 0))
    w.build(300); return w


INK, NIGHT, VIO, ROSE, PALE, CYAN = 0x160A38, 0x3A2296, 0x6A3CD0, 0xF05AA8, 0xF4D8FF, 0x5AF0F0
STARS = [(0.55, 0.52), (0.78, 0.40), (1.05, 0.50), (1.25, 0.34), (1.6, 0.44), (-0.55, 0.52), (-0.80, 0.38), (-1.1, 0.48), (-1.35, 0.30), (2.0, 0.50), (2.3, 0.36), (2.7, 0.48), (-1.9, 0.42), (-2.3, 0.52), (-2.7, 0.34), (3.1, 0.40), (0.0, 0.60)]
def paint(w, ao, size=2048):
    c = Paint(w, size); b = c.on('bell'); P, N = c.field_of(b, 'bell'); x, y, z = P.T; y = y - Y0; a = np.arctan2(x, z); out = np.hypot(x, z) > inner(a, y) + 0.035; b.fill(NIGHT); b.lay(VIO, ss(0.10, -0.02, y)); b.lay(VIO, ss(0.50, 0.56, y) * 0.9); fl = np.cos(a * 7); b.lay(ROSE, ss(0.0, -0.10, y - 0.05 * fl)); b.lay(PALE, (1 - ss(0.012, 0.022, np.abs(y + 0.085 - 0.03 * fl))) * out); b.lay(ROSE, (1 - ss(0.016, 0.028, np.abs(y - 0.115))) * out); b.lay(0x7A5AE8, ss(0.55, 0.9, N @ unit(A(-0.5, 0.75, 0.42))))
    for (p, h), (p2, h2) in zip(STARS, STARS[1:]):                                                    # a chart of a sky nobody has any more
        if abs(p - p2) < 0.5: t = np.clip(((a - p) * (p2 - p) + (y - h) * (h2 - h)) / ((p2 - p) ** 2 + (h2 - h) ** 2), 0, 1); d = np.hypot((a - p - t * (p2 - p)) * 0.58, y - h - t * (h2 - h)); b.lay(0x9A7AF8, (1 - ss(0.004, 0.009, d)) * out)
    st = 0 * y
    for i, (p, h) in enumerate(STARS): dx, dy = (a - p) * 0.58, y - h; q = np.abs(dx) ** 0.6 + np.abs(dy) ** 0.6; st = np.maximum(st, 1 - ss(0.13, 0.155, q * (1.0 if i % 3 else 0.8)))
    b.lay(CYAN, st * out); c.glow(b, st * out); b.lay(0x1E0A40, ~out * 1.0); fr = z > 0.2; m = y - (0.205 + 0.35 * x * x); b.lay(INK, (1 - ss(0.007, 0.013, np.abs(m))) * (np.abs(x) < 0.07) * fr); b.lay(ROSE, (1 - ss(0.035, 0.055, np.hypot(np.abs(x) - 0.38, (y - 0.19) * 1.4))) * fr * 0.7); b.done()
    b = c.on('crown'); P, N = c.field_of(b, 'crown'); y = P[:, 1] - Y0; b.fill(0xFF6A8E); b.lay(0xFFB8A8, ss(0.3, 0.7, N[:, 1])); b.lay(0xB02E72, ss(0.0, -0.45, N[:, 1])); b.lay(0xFFF0E0, ss(0.94, 1.00, y)); b.lay(0xB02E72, ss(0.2, 0.45, cavity(w.field['crown'], P, N, 0.03))); b.done()
    b = c.on('pearl'); b.fill(CYAN); b.lay(0xFFFFFF, ss(0.42, 0.25, b.v)); c.glow(b, 1.0 + 0 * b.v); b.done()
    b = c.on('ribbon'); e = np.abs(b.u * 2 - 1); b.fill(0xC84AC0); b.lay(VIO, ss(0.45, 0.0, b.v)); b.lay(0xFF9AD0, ss(0.62, 0.70, e)); b.lay(NIGHT, (1 - ss(0.10, 0.18, e)) * 0.7); b.lay(INK, np.maximum(ss(0.93, 0.97, e), ss(0.97, 0.99, b.v))); b.done()
    b = c.on('strand'); b.fill(VIO); b.lay(NIGHT, (np.abs(((b.v * 9) % 1) - 0.5) < 0.2) * 1.0); t = ss(0.80, 0.84, b.v); b.lay(CYAN, t); b.lay(0xFFFFFF, ss(0.88, 0.92, b.v)); c.glow(b, t); b.done()
    face.paint_eyes(c, w, 0xF04A9A, glow=0xFFC0E8, back=NIGHT, lidc=0x7A4AE0, lid2=0xF05AA8, size=0.72, slit=0.4); return face.shade(c, ao, (0.42, 0.32, 0.76), 0.45)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.35
VIEW = dict(at=(0, 0.20, 0), span=3.4)
STRIP = dict(at=(0, 0.15, 0.05), span=4.3)
