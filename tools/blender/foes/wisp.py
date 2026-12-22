"""wisp.py: the Stormglass Wisp: a piece of weather that got into a crystal and cannot get out: a cut-glass heart with a face in
it, six shards that go round it on nothing at all, and a tuft of lightning for hair. It is as cross as it is small."""
import numpy as np

import face
from anim import about
from kit import Foe, Rig, Paint, tube, fin, ss, unit
from mesh import Piece
from sdf import A, F

NS = 6
def sa(i): return i / NS * 2 * np.pi + 0.3
def shard_at(i): a = sa(i); return A(np.sin(a) * 0.46, 0.05 * (1 if i % 2 else -1), np.cos(a) * 0.46)
E = A(0.092, 0.035, 0.170)
def bones():
    b = [('root', None, (0, 0, 0)), ('core', 'root', (0, 0, 0)), ('lidL', 'core', tuple(E)), ('lidR', 'core', tuple(E * A(-1, 1, 1))), ('hair', 'core', (0, 0.24, -0.02)), ('ring', 'root', (0, 0, 0))]
    for i in range(NS): b += [(f'o{i}', 'ring', (0, 0, 0)), (f's{i}', f'o{i}', tuple(shard_at(i)))]
    return b


def gem(c, r, up, dn, n, tw=0.0, axis=(0, 1, 0), mid=0.0):
    """a cut stone: flat faces, point to point"""
    a = unit(A(*axis)); s = unit(np.cross(a, [0.3, 0.2, 1])); t = np.cross(s, a); c = np.asarray(c, float); th = np.arange(n) / n * 2 * np.pi + tw; ring = lambda y, k, d=0: [c + a * y + (s * np.sin(q + d) + t * np.cos(q + d)) * r * k for q in th]; h = np.pi / n
    return [([c + a * up] * n, ring(up * 0.42 + mid, 0.80), ), (ring(up * 0.42 + mid, 0.80), ring(-dn * 0.10 + mid, 1.0, h)), (ring(-dn * 0.10 + mid, 1.0, h), [c - a * dn] * n)]


def rows(w, name, chart, g, W, size, **kw):
    """each facet its own quad strip, so that the edges stay hard"""
    for j, (p, q) in enumerate(g):
        n = len(p)
        for i in range(n): k = (i + 1) % n; w.grid(f'{chart}{j}.{name}.{i}', Piece(np.array([[p[i], p[k]], [q[i], q[k]]]), closed=False), W(4), f'{chart}{j}', size, **kw)


def build(lod):
    sk = Rig(bones()); w = Foe('wisp', sk, lod, 512); k = w.k; on = lambda b: (lambda n: w.bone(np.zeros((2, 2, 3)), b)); n = 7
    rows(w, 'core', 'core', gem((0, 0, 0), 0.255, 0.36, 0.40, n, tw=0.0), on('core'), (90, 90), ink=0.9, mark=(0.25, 0, 0.4, 0))
    for i in range(NS): p = shard_at(i); big = 1.0 if i % 2 else 0.78; rows(w, f'shard{i}', 'shard', gem(p, 0.075 * big, 0.21 * big, 0.17 * big, 4, axis=(p[0] * 0.5, 1, p[2] * 0.5)), on(f's{i}'), (50, 70), ink=0.9, mark=(0.3, 0, 0.4, 0))
    for s, nm in ((1, 'L'), (-1, 'R')): face.eye(w, nm, s, E * A(s, 1, 1), 0.078, (s * 0.35, 0.0, 0.94), 'core', 'lid' + nm, R=(6, 5), C=(10, 8))
    a = np.linspace(-0.9, 0.9, 5); q = fin([A(np.sin(t) * 0.07, 0.24 + 0.02 * np.cos(t), -0.02) for t in a], [A(x, y, z) for x, y, z in ((-0.26, 0.42, -0.06), (-0.12, 0.58, -0.10), (0.03, 0.72, -0.06), (0.15, 0.56, -0.10), (0.27, 0.43, -0.06))], R=k(5, 4), sub=2, dip=0.55); w.grid('hair', q, w.bone(q.P, 'hair'), 'hair', (120, 100), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0.6, 0.2, 0, 0))
    w.build(8); return w


INK, DEEP, BLUE, SKY, WHITE, GOLD = 0x1A1450, 0x3A3AC8, 0x4A8AF8, 0x9AE8FF, 0xFFFFFF, 0xFFE04A
def paint(w, ao, size=2048):
    c = Paint(w, size)
    for nm, n in (('core', 7), ('shard', 4)):
        for j in range(3):
            b = c.on(f'{nm}{j}'); u, v = b.u, b.v; N, P = c.N[b.m], b.P; f = N @ unit(A(-0.45, 0.75, 0.5)); b.fill(BLUE); b.lay(SKY, ss(0.30, 0.34, f)); b.lay(WHITE, ss(0.78, 0.82, f)); b.lay(DEEP, ss(-0.22, -0.26, f)); e = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v) if j == 1 else (1 - v if j == 0 else v)); b.lay(SKY, ss(0.09, 0.06, e) * 0.9); z = np.abs(((u + v * 0.8) * 1.0 % 1) - 0.32); b.lay(WHITE, ss(0.05, 0.03, z) * (v > 0.2) * (v < 0.9) * 0.8)
            if nm == 'core':
                r = np.hypot(P[:, 0], (P[:, 1] + 0.01) * 0.9); fr = P[:, 2] > 0.02; b.lay(0x2A2A9A, (1 - ss(0.185, 0.20, r)) * fr * 0.55); m = P[:, 1] + 0.088 + 0.9 * P[:, 0] ** 2 - 0.012 * np.sign(np.sin(P[:, 0] * 130)); b.lay(GOLD, (1 - ss(0.009, 0.015, np.abs(m))) * (np.abs(P[:, 0]) < 0.075) * fr); c.glow(b, (1 - ss(0.009, 0.015, np.abs(m))) * (np.abs(P[:, 0]) < 0.075) * fr)
            c.glow(b, 0.22 + 0 * v); b.done()
    b = c.on('hair'); v = b.v; b.fill(GOLD); b.lay(WHITE, ss(0.45, 0.15, v)); b.lay(0xFF9A3A, ss(0.80, 0.86, v)); c.glow(b, 0.9 - 0.2 * v); b.lay(0x7A2A6A, np.maximum(ss(0.93, 0.98, v), ss(0.965, 0.99, np.abs(b.u * 2 - 1)))); b.done()
    face.paint_eyes(c, w, 0xFFC21E, glow=0xFFF6A0, back=BLUE, lidc=0x3A5AE0, lid2=DEEP, size=0.74, slit=0.3); return face.shade(c, ao, (0.40, 0.36, 0.80), 0.35)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.2
VIEW = dict(at=(0, 0.08, 0), span=1.7)
STRIP = dict(at=(0, 0.08, 0.05), span=2.3)
