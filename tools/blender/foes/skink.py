"""skink.py: the Mossback Skink: a jungle lizard that never sits still long enough to know that things are growing on it: moss
down its back, two toadstools, a ruff it throws open like an umbrella, and a leaf for a tail."""
import numpy as np

import beasts as B
import face
from kit import Foe, Rig, Paint, line, fin, sheet, ss, unit
from sdf import A, F, ball, limb, melt, rot, cavity

J = dict(root=A(0, 0.36, -0.14), chest=A(0, 0.38, 0.14), neck=A(0, 0.42, 0.34), head=A(0, 0.48, 0.50), jaw=A(0, 0.41, 0.52), lidL=A(0.150, 0.585, 0.620), t1=A(0, 0.36, -0.42), t2=A(0, 0.33, -0.72), t3=A(0, 0.33, -1.00),
         hipFL=A(0.17, 0.36, 0.20), kneeFL=A(0.36, 0.30, 0.10), footFL=A(0.36, 0.03, 0.26), hipBL=A(0.16, 0.36, -0.26), kneeBL=A(0.38, 0.32, -0.12), footBL=A(0.38, 0.03, -0.30))
EXTRA = [('ruffL', 'neck', (0.12, 0.46, 0.40)), ('ruffR', 'neck', (-0.12, 0.46, 0.40)), ('leaf', 't3', (0, 0.35, -1.16))]
BONES, P = B.bones(J, 3, EXTRA)
def bones(): return BONES


def body(): return melt(0.09, ball((0, 0.40, 0.12), (0.215, 0.19, 0.27)), ball((0, 0.37, -0.20), (0.20, 0.175, 0.28)), limb([(0, 0.36, -0.34), (0, 0.33, -0.70), (0, 0.33, -1.02), (0, 0.37, -1.20)], [0.150, 0.095, 0.055, 0.020], n=10), limb([(0, 0.42, 0.26), (0, 0.46, 0.44)], [0.155, 0.150], n=3))
def moss(): return melt(0.05, *[ball((x, y, z), (rx, 0.075, rz)) for x, y, z, rx, rz in ((0, 0.575, 0.14, 0.13, 0.13), (0.05, 0.560, -0.04, 0.13, 0.13), (-0.04, 0.545, -0.20, 0.13, 0.13), (0.02, 0.520, -0.36, 0.10, 0.12), (0, 0.455, -0.54, 0.07, 0.11))], *[limb([(x, y, z), (x * 1.3, y + 0.10, z - 0.05)], [0.030, 0.004], n=3) for x, y, z in ((0.05, 0.62, 0.16), (-0.07, 0.60, 0.06), (0.09, 0.60, -0.04), (-0.03, 0.60, -0.16), (0.04, 0.57, -0.32))])
SHROOM = [(A(-0.085, 0.60, -0.08), A(-0.35, 1, -0.1), 0.095), (A(0.075, 0.585, -0.24), A(0.35, 1, -0.2), 0.070)]
def shrooms(): return melt(0.008, *[f for p, n, r in SHROOM for f in (limb([p, p + unit(n) * r * 1.3], [r * 0.34, r * 0.28], n=3), F(lambda P, p=p, n=unit(n), r=r: (lambda d: np.maximum(np.linalg.norm(d - (d @ n)[:, None] * n * 0.35, axis=1) - r, -(d @ n) - r * 0.12))(P - p - n * r * 1.35), p - 0.35, p + 0.35))])
def head(): return melt(0.04, ball((0, 0.52, 0.58), (0.190, 0.135, 0.185)), ball((0, 0.485, 0.74), (0.150, 0.080, 0.150)), *[ball((s * 0.128, 0.575, 0.600), (0.090, 0.090, 0.095)) for s in (1, -1)])
def jaw(): return melt(0.03, ball((0, 0.425, 0.62), (0.165, 0.055, 0.170)), ball((0, 0.425, 0.74), (0.135, 0.045, 0.135)))
def tongue(): return limb([(0, 0.440, 0.62), (0, 0.450, 0.80), (0, 0.425, 0.90)], [0.050, 0.045, 0.020], [0.014, 0.012, 0.008], n=6)


def legf(l):
    s = 1 if l[1] == 'L' else -1; h, k, f = P['hip' + l], P['knee' + l], P['foot' + l]; r = 1.15 if l[0] == 'B' else 1.0; toes = [limb([f + A(0, 0.005, 0.0), f + A(s * x, -0.008, z)], [0.036, 0.030], n=3) for x, z in ((-0.03, 0.115), (0.04, 0.105), (0.095, 0.055))]; pads = [ball(f + A(s * x, -0.006, z), (0.034, 0.024, 0.034)) for x, z in ((-0.03, 0.125), (0.043, 0.113), (0.103, 0.058))]
    return melt(0.025, limb([h, k], [0.092 * r, 0.070 * r], n=4), limb([k, f], [0.070 * r, 0.044], n=4), *toes, *pads)


def legw(sk, l):
    def w(Q):
        e = np.eye(len(sk.names)); k, f, h = P['knee' + l], P['foot' + l], P['hip' + l]; n = unit(unit(f - k) + unit(k - h)); t = ss(-0.035, 0.035, (Q - k) @ n); u = ss(0.075, 0.045, Q[:, 1]) * t; return np.outer(1 - t, e[sk.index['hip' + l]]) + np.outer(t * (1 - u), e[sk.index['knee' + l]]) + np.outer(u, e[sk.index['foot' + l]])
    return w


def ruff(s, k):
    a = np.linspace(-0.55, 1.15, 6); root = [A(s * 0.13 * np.cos(t * 0.8), 0.46 + 0.10 * np.sin(t), 0.42) for t in a]; tips = [A(s * (0.10 + (0.40 + 0.05 * (i % 2)) * np.cos(t)), 0.46 + (0.42 + 0.05 * (i % 2)) * np.sin(t), 0.26) for i, t in enumerate(a)]; return fin(root, tips, R=k(5, 4), sub=2, dip=0.26, bow=A(0, 0, 0.03))


def build(lod):
    sk = Rig(BONES); w = Foe('skink', sk, lod, 512); k = w.k; J_ = ['t3', 't2', 't1', 'root', 'chest', 'neck']; X = np.array([-0.98, -0.72, -0.42, 0.0, 0.34])
    def bw(Q):
        z = np.asarray(Q).reshape(-1, 3)[:, 2]; e = np.eye(len(sk.names)); o = np.outer(np.ones(len(z)), e[sk.index[J_[0]]])
        for j, x in zip(J_[1:], X): t = ss(x - 0.09, x + 0.09, z)[:, None]; o = o * (1 - t) + t * e[sk.index[j]]
        return o
    w.blob('body', body(), bw, k(560, 300), 0.030, tex=1.1); w.blob('moss', moss(), bw, k(330, 170), 0.028, sym=False, tex=0.9); w.blob('shrooms', shrooms(), bw, k(200, 100), 0.018, sym=False, tex=0.9); w.blob('head', head(), 'head', k(440, 250), 0.024, tex=1.5); w.blob('jaw', jaw(), 'jaw', k(150, 90), 0.020, tex=1.1); w.blob('tongue', tongue(), 'jaw', k(50, 30), 0.012, tex=0.6)
    for l in B.LEGS: w.blob('leg' + l, legf(l), legw(sk, l), k(165, 90), 0.020, sym=False, tex=0.8)
    for s, n in ((1, 'L'), (-1, 'R')): face.eye(w, n, s, A(s * J['lidL'][0], *J['lidL'][1:]), 0.082, (s * 0.66, 0.10, 0.74), 'head', 'lid' + n, R=(6, 5), C=(10, 8)); q = ruff(s, k); w.grid('ruff' + n, q, w.bone(q.P, 'ruff' + n), 'ruff', (150, 90), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.15, 0, 0))
    def S_(u, v): e = u * 2 - 1; wd = 0.20 * np.maximum(0.04, np.sin(np.pi * np.clip(v, 0, 1) ** 0.8) ** 0.8); return np.stack([e * wd, 0.36 + 0.10 * v + 0.05 * np.abs(e) * np.sin(np.pi * v) + 0.05 * v * v, -1.12 - 0.52 * v], 1)
    q = sheet(S_, k(8, 6), 5); w.grid('leaf', q, w.bone(q.P, 'leaf'), size=(90, 110), ink=0, mark=(0, 0.15, 0, 0)); w.build(320); return w


INK, GREEN, DEEP, LIME, CREAM, CORAL, CORAL2 = 0x14283A, 0x2FB88A, 0x1A7E78, 0x8AEFB0, 0xFFF2C8, 0xFF7A5A, 0xD8386A
def paint(w, ao, size=2048):
    c = Paint(w, size); b = c.on('body'); Q, N = c.field_of(b, 'body'); x, y, z = Q.T; b.fill(GREEN); b.lay(DEEP, ss(0.3, 0.6, N[:, 1])); b.lay(CREAM, ss(-0.30, -0.42, N[:, 1] + 0.10 * np.sin(z * 26))); side = np.abs(N[:, 0]) > 0.35
    for i in range(7): z0 = 0.16 - 0.17 * i; b.lay(LIME, (1 - ss(0.040 * (1 - i * 0.07), 0.050 * (1 - i * 0.07), np.hypot(z - z0, (y - 0.40 + 0.012 * i) * 1.0))) * side); b.lay(DEEP, (1 - ss(0.018, 0.026, np.hypot(z - z0, y - 0.40 + 0.012 * i))) * side)
    b.done(); b = c.on('moss'); Q, N = c.field_of(b, 'moss'); b.fill(0x7ABF3A); b.lay(0xC8EA5A, ss(0.45, 0.8, N[:, 1])); b.lay(0x3E7E36, ss(0.1, -0.3, N[:, 1])); cv = cavity(w.field['moss'], Q, N, 0.03); b.lay(0x3E7E36, ss(0.2, 0.45, cv)); b.done()
    b = c.on('shrooms'); Q, N = c.field_of(b, 'shrooms'); b.fill(0xFFF0D8)
    for p, n, r in SHROOM:
        n = unit(n); d = Q - p - n * r * 1.35; near = np.linalg.norm(d, axis=1) < r * 1.35; h = d @ n; cap = near & (h > -r * 0.10); b.lay(0xF04A3E, cap * 1.0); b.lay(0xB82A4A, cap * ss(0.10 * r, -0.05 * r, h)); e = unit(d)
        for a in range(5): q = unit(n * 0.7 + 0.75 * A(np.cos(a * 1.26), 0, np.sin(a * 1.26))); b.lay(0xFFF6E0, (1 - ss(0.20, 0.24, np.linalg.norm(e - q, axis=1))) * cap)
        b.lay(0xFFF6E0, (1 - ss(0.22, 0.26, np.linalg.norm(e - n, axis=1))) * cap)
    b.done(); b = c.on('head'); Q, N = c.field_of(b, 'head'); x, y, z = Q.T; b.fill(GREEN); b.lay(DEEP, ss(0.55, 0.8, N[:, 1]) * (z < 0.74)); b.lay(LIME, (1 - ss(0.020, 0.030, np.abs(np.abs(x) - 0.055 - 0.05 * (0.8 - z)))) * (N[:, 1] > 0.3) * (z > 0.56)); b.lay(CREAM, ss(0.470, 0.462, y)); m = y - (0.462 + 0.10 * np.maximum(0, np.abs(x) - 0.08)); b.lay(INK, (1 - ss(0.004, 0.009, np.abs(m))) * (z > 0.52) * (N[:, 1] > -0.8)); b.lay(0xB8305E, (N[:, 1] < -0.6) * (y < 0.46)); t = np.abs(((np.where(np.abs(N[:, 0]) > 0.6, z, x) * 17) % 1) - 0.5) * 2; b.lay(0xFFFFFF, (m < -0.002) * (m > -0.030 * (1 - t)) * (z > 0.56) * (N[:, 1] > -0.75)); b.lay(INK, 1 - ss(0.009, 0.014, np.hypot(np.abs(x) - 0.045, (z - 0.850) + (y - 0.53) * 0.8))); b.lay(CORAL, (1 - ss(0.026, 0.042, np.hypot(z - 0.62, (y - 0.485) * 1.4))) * (np.abs(N[:, 0]) > 0.5) * 0.9); b.done()
    b = c.on('jaw'); Q, N = c.field_of(b, 'jaw'); b.fill(CREAM); b.lay(0xD8C488, ss(-0.3, -0.7, N[:, 1])); b.lay(0xB8305E, ss(0.45, 0.6, N[:, 1])); b.done(); b = c.on('tongue'); b.fill(0xFF7A9A); b.done()
    for l in B.LEGS: b = c.on('leg' + l); Q, N = c.field_of(b, 'leg' + l); y = Q[:, 1]; b.fill(GREEN); b.lay(DEEP, (np.abs(((y * 11) % 1) - 0.5) < 0.17) * (y > 0.12)); b.lay(LIME, ss(0.10, 0.07, y)); b.lay(CORAL, (np.linalg.norm(Q[:, [0, 2]] - P['foot' + l][[0, 2]], axis=1) > 0.095) * (y < 0.06)); b.done()
    b = c.on('ruff'); u, v = b.u, b.v; f = np.abs(((u * 5 + 0.5) % 1) - 0.5) * 2; b.fill(CORAL); b.lay(0xFFC24A, ss(0.55, 0.62, v)); b.lay(CORAL2, ss(0.25, 0.0, v)); b.lay(CORAL2, ss(0.86, 0.95, f)); q = np.hypot((((u * 5) % 1) - 0.5) * 0.6, v - 0.45); b.lay(0xFFF6D0, 1 - ss(0.11, 0.125, q)); b.lay(0x2A2468, 1 - ss(0.06, 0.075, q)); b.lay(INK, np.maximum(ss(0.945, 0.98, v), ss(0.975, 0.992, np.abs(u * 2 - 1)))); b.done()
    b = c.on('leaf'); u, v = b.u, b.v; e = np.abs(u * 2 - 1); b.fill(0x8ACB3E); b.lay(0xE8F07A, ss(0.5, 1.0, v)); b.lay(0x3E7E36, 1 - ss(0.05, 0.12, e)); b.lay(0x3E7E36, (1 - ss(0.05, 0.11, np.abs(((v * 6 - e * 0.9) % 1) - 0.5))) * 0.7); b.lay(INK, np.maximum(ss(0.88, 0.95, e), ss(0.96, 0.985, v))); b.done()
    face.paint_eyes(c, w, 0xFFB428, glow=0xFFF08A, back=GREEN, lidc=GREEN, lid2=DEEP, size=0.72, slit=0.55); return face.shade(c, ao, (0.36, 0.42, 0.66), 0.5)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.25
VIEW = dict(at=(0, 0.42, -0.25), span=2.5)
STRIP = dict(at=(0, 0.42, -0.15), span=2.8)
