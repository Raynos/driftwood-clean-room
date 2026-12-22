"""moth.py: the Lantern Moth: a powder puff in a stole, four painted wings with eyes on them, two feathers for a hat and a lit
paper lantern where the rest of it should be. Pretty, and it knows, and it bites."""
import numpy as np

import face
from anim import about
from kit import Foe, Rig, Paint, line, tube, sheet, fin, ss, unit
from sdf import A, F, ball, limb, melt, rot, cavity

E = A(0.105, 0.105, 0.245)
def bones():
    b = [('root', None, (0, 0, 0)), ('head', 'root', (0, 0.06, 0.12)), ('belly', 'root', (0, -0.04, -0.06)), ('belly2', 'belly', (0, -0.10, -0.24)), ('lidL', 'head', tuple(E)), ('lidR', 'head', tuple(E * A(-1, 1, 1)))]
    for s, n in ((1, 'L'), (-1, 'R')): b += [('w' + n, 'root', (s * 0.07, 0.07, 0.02)), ('h' + n, 'root', (s * 0.07, 0.03, -0.06)), ('ant' + n, 'head', (s * 0.05, 0.19, 0.20)), ('leg' + n, 'root', (s * 0.06, -0.10, 0.05))]
    return b


def fluff():
    r = np.random.default_rng(4); fs = [ball((0, 0.0, 0.0), (0.135, 0.125, 0.140))]
    for i in range(18): y = 1 - 2 * (i + 0.5) / 18; a = i * 2.4; d = A(np.cos(a) * np.sqrt(1 - y * y), y, np.sin(a) * np.sqrt(1 - y * y)); fs.append(limb([d * 0.09, d * 0.15 + A(0, -0.01, -0.02), d * 0.195 + A(0, -0.045, -0.03)], [0.060, 0.045, 0.006], n=5))
    return melt(0.03, *fs)
def head(): return melt(0.03, ball((0, 0.085, 0.185), (0.150, 0.130, 0.120)), limb([(0, 0.04, 0.27), (0, 0.00, 0.33), (0, 0.015, 0.37)], [0.022, 0.014, 0.006], n=6))
def belly(): return F(lambda P: (lambda t, r: np.maximum(r - np.interp(t, [-0.05, 0.02, 0.15, 0.30, 0.40, 0.46], [0.03, 0.09, 0.135, 0.120, 0.060, 0.01]) - 0.008 * np.cos(t * 100), np.maximum(-0.04 - t, t - 0.46)) * 0.8)((P - A(0, -0.03, -0.06)) @ AX, np.linalg.norm(np.cross(P - A(0, -0.03, -0.06), AX), axis=1)), A(-.2, -.45, -.62), A(.2, .12, .05))
AX = unit(A(0, -0.42, -0.90))


def wing(s, hind, k):
    rt = [A(s * 0.05, 0.08, 0.09), A(s * 0.06, 0.07, 0.01), A(s * 0.05, 0.05, -0.05)] if not hind else [A(s * 0.05, 0.05, 0.0), A(s * 0.05, 0.03, -0.07), A(s * 0.04, 0.02, -0.11)]
    tp = [(0.50, 0.40), (0.76, 0.34), (0.84, 0.16), (0.74, 0.0), (0.60, -0.10), (0.42, -0.12)] if not hind else [(0.50, -0.06), (0.60, -0.22), (0.54, -0.38), (0.40, -0.50), (0.30, -0.72), (0.20, -0.46), (0.10, -0.34)]
    return fin(rt, [A(s * x, 0.10 if not hind else 0.03, z) for x, z in tp], R=k(6, 5), sub=2, dip=0.07, bow=A(0, 0.035, 0))


def ant(s, k):
    p = [A(s * 0.05, 0.19, 0.20), A(s * 0.09, 0.31, 0.25), A(s * 0.17, 0.41, 0.24), A(s * 0.27, 0.44, 0.17)]
    from kit import crom
    def S_(u, v): q = crom(np.array(p), v); e = u * 2 - 1; d = unit(A(s * 0.5, -0.6, 0.5)); wd = 0.055 * np.sin(np.pi * np.clip(0.08 + 0.92 * v, 0, 1)) ** 0.6; return q + d * (e * wd)[:, None]
    return sheet(S_, k(8, 6), 3)


def build(lod):
    sk = Rig(bones()); w = Foe('moth', sk, lod, 512); k = w.k; w.blob('fluff', fluff(), 'root', k(560, 300), 0.018, sym=False, tex=1.1); w.blob('head', head(), 'head', k(330, 180), 0.018, tex=1.3); w.blob('belly', belly(), lambda P: line(sk, P, ['belly', 'belly2'], 0.05), k(300, 170), 0.018, tex=1.2, mark=(0.35, 0, 0, 0))
    for s, n in ((1, 'L'), (-1, 'R')):
        face.eye(w, n, s, E * A(s, 1, 1), 0.075, (s * 0.55, 0.05, 0.83), 'head', 'lid' + n, R=(6, 5), C=(10, 8)); q = wing(s, 0, k); w.grid('fore' + n, q, w.bone(q.P, 'w' + n), 'fore', (190, 170), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.2, 0, 0)); q = wing(s, 1, k); w.grid('hind' + n, q, w.bone(q.P, 'h' + n), 'hind', (180, 150), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.2, 0, 0)); q = ant(s, k); w.grid('ant' + n, q, w.bone(q.P, 'ant' + n), 'ant', (40, 110), ink=0)
        for i in range(2): p = A(s * (0.06 + 0.02 * i), -0.10, 0.07 - 0.07 * i); q = tube([p, p + A(s * 0.05, -0.08, 0.02), p + A(s * 0.03, -0.17, -0.02)], [0.018, 0.013, 0.008], C=k(5, 3), R=3, up=(0, 0, 1)); w.grid(f'leg{n}{i}', q, w.bone(q.P, 'leg' + n), 'leg', (16, 30), ink=0.6)
    w.build(260); return w


INK, CREAM, LILAC, PLUM, TEAL, GOLD, ROSE = 0x241248, 0xFFF4E0, 0xC8A8F0, 0x5A3AA8, 0x2FC8C0, 0xFFC83A, 0xFF7AA8
def paint(w, ao, size=2048):
    c = Paint(w, size); b = c.on('fluff'); P, N = c.field_of(b, 'fluff'); r = np.linalg.norm(P, axis=1); b.fill(CREAM); b.lay(LILAC, ss(0.1, 0.35, cavity(w.field['fluff'], P, N, 0.025))); b.lay(LILAC, ss(0.02, -0.4, N[:, 1]) * 0.8); b.lay(ROSE, ss(0.165, 0.185, r) * 0.8); b.done()
    b = c.on('head'); P, N = c.field_of(b, 'head'); x, y, z = P.T; b.fill(PLUM); b.lay(CREAM, ss(0.075, 0.055, y + 0.25 * np.abs(x)) * (z > 0.12)); b.lay(GOLD, (1 - ss(0.022, 0.030, np.hypot(x, (y - 0.17) * 0.9))) * (z > 0.2)); b.lay(ROSE, (1 - ss(0.022, 0.034, np.hypot(np.abs(x) - 0.10, y - 0.022))) * (z > 0.15)); b.lay(INK, ss(0.31, 0.32, z)); m = y - 0.028 - 0.5 * np.abs(x); b.lay(INK, (1 - ss(0.004, 0.008, np.abs(m))) * (np.abs(x) < 0.045) * (z > 0.24)); b.done()
    b = c.on('belly'); P, N = c.field_of(b, 'belly'); t = (P - A(0, -0.03, -0.06)) @ AX; b.fill(0xFFB02E); b.lay(0xFFE88A, ss(0.12, 0.02, np.abs(t - 0.20)) * 0.9); rb = np.abs(((t * 100 / 6.2832) % 1) - 0.5); b.lay(0xC8562E, (1 - ss(0.05, 0.12, np.abs(rb - 0.5) * 1.0)) * 0.8); b.lay(PLUM, np.maximum(ss(0.035, 0.02, t), ss(0.385, 0.40, t))); c.glow(b, 0.95 * (t > 0.03) * (t < 0.39)); b.done()
    for nm, n in (('fore', 5), ('hind', 6)):
        b = c.on(nm); u, v = b.u, b.v; f = np.abs(((u * n + 0.5) % 1) - 0.5) * 2; b.fill(0x7A5AE0 if nm == 'fore' else 0x4A8AE8); b.lay(TEAL, ss(0.42, 0.50, v + 0.05 * np.sin(u * 20))); b.lay(PLUM, ss(0.74, 0.78, v)); b.lay(CREAM, (1 - ss(0.05, 0.065, np.hypot((((u * n * 1.0) % 1) - 0.5) * 0.30, v - 0.875)))); b.lay(LILAC, ss(0.20, 0.05, v)); b.lay(INK, ss(0.93, 0.99, f) * ss(0.9, 0.7, v) * 0.6)
        q = np.hypot((u - (0.36 if nm == 'fore' else 0.40)) * (1.25 if nm == 'fore' else 1.5), v - 0.54); [b.lay(col, 1 - ss(r, r + 0.014, q)) for col, r in ((INK, 0.185), (GOLD, 0.165), (0xE8437E, 0.115), (INK, 0.075))]; b.lay(0xFFFFFF, 1 - ss(0.024, 0.032, np.hypot(u - (0.33 if nm == 'fore' else 0.37), v - 0.58))); c.glow(b, (1 - ss(0.165, 0.18, q)) * ss(0.08, 0.10, q) * 0.45); b.lay(INK, np.maximum(ss(0.95, 0.98, v), ss(0.975, 0.992, np.abs(u * 2 - 1)))); b.done()
    b = c.on('ant'); e = np.abs(b.u * 2 - 1); b.fill(GOLD); b.lay(0xC8702E, (np.abs(((b.v * 11 - e * 0.8) % 1) - 0.5) < 0.16) * 1.0); b.lay(PLUM, 1 - ss(0.12, 0.2, e)); b.lay(INK, ss(0.90, 0.96, e)); b.done(); b = c.on('leg'); b.fill(PLUM); b.done()
    face.paint_eyes(c, w, 0x2FC8C0, glow=0xD0FFF4, back=PLUM, lidc=0x8A6AE0, lid2=PLUM, size=0.76); return face.shade(c, ao, (0.42, 0.34, 0.72), 0.5)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.2
VIEW = dict(at=(0, 0.02, -0.08), span=2.0)
STRIP = dict(at=(0, 0.02, -0.05), span=2.3)
