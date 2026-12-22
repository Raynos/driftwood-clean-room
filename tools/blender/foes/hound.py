"""hound.py: the Bone Hound: somebody's good dog, a very long time ago: a skull with a cold fire in it, a cage of ribs round the
same fire, plates down its back, and still the collar."""
import numpy as np

import beasts as B
import face
from kit import Foe, Rig, Paint, line, fin, sheet, ss, unit, tube, globe
from mesh import Piece
from sdf import A, F, ball, limb, melt, carve, rot, cavity
from skink import legw as _lw

J = dict(root=A(0, 0.66, -0.30), chest=A(0, 0.70, 0.10), neck=A(0, 0.82, 0.32), head=A(0, 1.02, 0.48), jaw=A(0, 0.925, 0.52), lidL=A(0.088, 1.055, 0.625), t1=A(0, 0.72, -0.48), t2=A(0, 0.84, -0.72), t3=A(0, 1.00, -0.88),
         hipFL=A(0.15, 0.66, 0.20), kneeFL=A(0.17, 0.36, 0.10), footFL=A(0.17, 0.05, 0.22), hipBL=A(0.14, 0.64, -0.38), kneeBL=A(0.17, 0.38, -0.22), footBL=A(0.17, 0.05, -0.44))
EXTRA = [('mane', 'neck', (0, 0.96, 0.30)), ('tag', 'neck', (0, 0.80, 0.385))]
BONES, P = B.bones(J, 3, EXTRA)
def bones(): return BONES


def spine():
    fs = [limb([(0, 0.70, -0.52), (0, 0.80, -0.30), (0, 0.82, 0.0), (0, 0.84, 0.22), (0, 0.98, 0.42)], [0.060, 0.062, 0.066, 0.070, 0.075], n=12), ball((0, 0.67, -0.40), (0.150, 0.110, 0.125)), ball((0, 0.62, 0.22), (0.055, 0.17, 0.055))]
    for z, h in ((-0.30, 0.11), (-0.14, 0.13), (0.03, 0.15), (0.19, 0.15)): y = np.interp(z, [-0.52, -0.3, 0, 0.22], [0.70, 0.80, 0.82, 0.84]); fs.append(limb([(0, y, z), (0, y + h, z - 0.07)], [0.045, 0.010], n=3))
    for i, z in enumerate((-0.12, 0.00, 0.12, 0.235)):
        r = (0.155, 0.185, 0.195, 0.175)[i]; d = (0.27, 0.32, 0.34, 0.30)[i]
        for s in (1, -1): fs.append(limb([(0, 0.81, z), (s * r * 0.85, 0.77, z + 0.01), (s * r, 0.64, z + 0.04), (s * r * 0.55, 0.81 - d, z + 0.10)], [0.038, 0.038, 0.034, 0.024], n=10))
    fs += [ball((s * 0.13, 0.70, 0.20), (0.060, 0.115, 0.10)) for s in (1, -1)]; return melt(0.022, *fs)
def skull(): return melt(0.022, melt(0.04, ball((0, 1.05, 0.50), (0.140, 0.130, 0.165)), limb([(0, 1.02, 0.60), (0, 0.985, 0.76), (0, 0.965, 0.90)], [0.095, 0.072, 0.052], [0.075, 0.052, 0.044], n=8)), *[f for s in (1, -1) for f in (limb([(s * 0.05, 1.125, 0.66), (s * 0.110, 1.140, 0.58), (s * 0.140, 1.09, 0.44)], [0.022, 0.034, 0.030], n=6), limb([(s * 0.085, 1.13, 0.44), (s * 0.145, 1.27, 0.38), (s * 0.150, 1.38, 0.28)], [0.055, 0.045, 0.008], [0.03, 0.025, 0.006], n=6), limb([(s * 0.045, 0.945, 0.86), (s * 0.048, 0.855, 0.872)], [0.022, 0.003], n=3), *[limb([(s * (0.055 + 0.010 * i), 0.955, 0.79 - 0.065 * i), (s * (0.057 + 0.010 * i), 0.905, 0.79 - 0.065 * i)], [0.018, 0.004], n=3) for i in range(3)])])
def jaw(): return melt(0.014, limb([(s_ * 0, 0.925, 0.52) for s_ in (1,)] + [(0, 0.900, 0.68), (0, 0.900, 0.85)], [0.080, 0.062, 0.042], [0.036, 0.028, 0.024], n=6), *[limb([(s * (0.036 + 0.008 * i), 0.91, 0.84 - 0.07 * i), (s * (0.038 + 0.008 * i), 0.965 + 0.025 * (i == 0), 0.845 - 0.07 * i)], [0.017, 0.003], n=3) for s in (1, -1) for i in range(3)])
def tailb(): return melt(0.012, *[ball(p, r) for p, r in zip([A(0, 0.71, -0.50), A(0, 0.75, -0.60), A(0, 0.81, -0.69), A(0, 0.88, -0.77), A(0, 0.95, -0.84), A(0, 1.02, -0.89), A(0, 1.09, -0.92)], (0.052, 0.050, 0.046, 0.042, 0.038, 0.034, 0.040))], limb([(0, 0.70, -0.48), (0, 0.84, -0.73), (0, 1.09, -0.92)], [0.022, 0.018, 0.012], n=6))


def legf(l):
    s = 1 if l[1] == 'L' else -1; h, k, f = P['hip' + l], P['knee' + l], P['foot' + l]; b = l[0] == 'B'; return melt(0.02, limb([h, (h + k) / 2, k], [0.066 if b else 0.052, 0.036, 0.046], n=6), limb([k, (k + f) / 2, f], [0.046, 0.030, 0.036], n=6), ball(k, 0.050), *[limb([f + A(0, 0.0, 0.0), f + A(s * x, 0.012, 0.06), f + A(s * x * 1.3, -0.030, 0.125)], [0.034, 0.028, 0.010], n=5) for x in (-0.035, 0.0, 0.035)])


def flame(root, tips, k, R=5): return fin(root, tips, R=k(R, R - 1), sub=2, dip=0.55)


def build(lod):
    sk = Rig(BONES); w = Foe('hound', sk, lod, 512); k = w.k; bw = lambda Q: line(sk, Q, ['root', 'chest', 'neck'], 0.09)
    w.blob('spine', spine(), lambda Q: line(sk, Q * A(0, 0, 1) + A(0, 0.74, 0), ['root', 'chest', 'neck'], 0.08) if False else zw(sk, Q), k(900, 480), 0.020, tex=1.1); w.blob('skull', skull(), 'head', k(560, 300), 0.016, tex=1.5); w.blob('jaw', jaw(), 'jaw', k(170, 90), 0.013, tex=0.9); w.blob('tail', tailb(), lambda Q: line(sk, Q, ['t1', 't2', 't3'], 0.05), k(190, 100), 0.020, tex=0.7)
    for l in B.LEGS: w.blob('leg' + l, legf(l), hw(sk, l), k(130, 76), 0.018, sym=False, tex=0.7)
    q = globe(A(0, 0.655, 0.07), A(0.112, 0.125, 0.180), k(7, 5), k(9, 6), (0, 0, 1)); w.grid('heart', q, w.bone(q.P, 'chest'), size=(80, 70), ink=0, mark=(0.6, 0, 0, 0))
    for s, n in ((1, 'L'), (-1, 'R')): face.eye(w, n, s, A(s * J['lidL'][0], *J['lidL'][1:]), 0.050, (s * 0.66, 0.0, 0.75), 'head', 'lid' + n, R=(5, 4), C=(9, 7))
    q = flame([A(0, 1.14, 0.42), A(0, 1.00, 0.26), A(0, 0.86, 0.10)], [A(0, 1.40, 0.20), A(0, 1.30, 0.06), A(0, 1.22, -0.08), A(0, 1.06, -0.14), A(0, 0.98, -0.16)], k); w.grid('mane', q, w.bone(q.P, 'mane'), size=(120, 80), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0.3, 0.1, 0, 0))
    n = k(12, 8); a = np.arange(n) / n * 2 * np.pi; T = rot(-48); Cc = A(0, 0.885, 0.315); q = Piece(np.array([[Cc + T @ A(np.sin(i) * r, y, np.cos(i) * r) for i in a] for y, r in ((0.034, 0.108), (0.0, 0.122), (-0.034, 0.112))])); w.grid('collar', q, w.bone(q.P, 'neck'), size=(120, 26), ink=0.8)
    q = globe(A(0, 0.762, 0.392), A(0.045, 0.048, 0.016), k(6, 5), k(9, 7), (0, 0, 1)); w.grid('tag', q, w.bone(q.P, 'tag'), size=(40, 30), ink=0.7, mark=(0, 0, 0, 1)); w.build(320); return w


def zw(sk, Q):
    z = Q[:, 2]; e = np.eye(len(sk.names)); a, b = ss(-0.20, -0.06, z), ss(0.26, 0.38, z); return np.outer(1 - a, e[sk.index['root']]) + np.outer(a * (1 - b), e[sk.index['chest']]) + np.outer(a * b, e[sk.index['neck']])


def hw(sk, l):
    def w(Q):
        e = np.eye(len(sk.names)); k, f, h = P['knee' + l], P['foot' + l], P['hip' + l]; n = unit(unit(f - k) + unit(k - h)); t = ss(-0.03, 0.03, (Q - k) @ n); u = ss(0.095, 0.065, Q[:, 1]) * t; return np.outer(1 - t, e[sk.index['hip' + l]]) + np.outer(t * (1 - u), e[sk.index['knee' + l]]) + np.outer(u, e[sk.index['foot' + l]])
    return w


BONE, SHADE, DARK, FIRE, WHITE, INK = 0xFFF6E2, 0xC2AEDC, 0x3A2A5E, 0x36E8D0, 0xE8FFF6, 0x1E1436
def bone(c, b, name, h):
    Q, N = c.field_of(b, name); cv = cavity(c.foe.field[name], Q, N, h); b.fill(BONE); b.lay(SHADE, ss(0.0, -0.5, N[:, 1])); b.lay(DARK, ss(0.25, 0.5, cv) * 0.8); return Q, N


def paint(w, ao, size=2048):
    c = Paint(w, size); b = c.on('spine'); Q, N = bone(c, b, 'spine', 0.03); x, y, z = Q.T; ins = (N * (Q - A(0, 0.66, 0.07))).sum(1) < 0; b.lay(0x2A9AA8, (ins & (np.abs(x) < 0.2) & (y < 0.80) & (z > -0.2)) * 1.0); b.lay(FIRE, ss(0.88, 0.96, y) * (z < 0.3)); b.done()
    b = c.on('skull'); Q, N = bone(c, b, 'skull', 0.025); x, y, z = Q.T; d = np.hypot(np.abs(x) - 0.095, 0) * 0 + np.hypot((z - 0.60) * 1.0, (y - 1.045) * 1.1); b.lay(DARK, (1 - ss(0.072, 0.082, d)) * (np.abs(N[:, 0]) + N[:, 2] > 0.25) * (np.abs(x) > 0.03)); b.lay(DARK, 1 - ss(0.016, 0.024, np.hypot(np.abs(x) - 0.022, (y - 0.990) * 0.8) + 9 * (z < 0.86))); b.lay(DARK, (N[:, 1] < -0.6) * (y < 0.97) * (z > 0.5)); cr = np.abs(x - 0.05 - 0.02 * np.sign(np.sin(z * 90)) - 0.1 * (z - 0.5)); b.lay(DARK, (1 - ss(0.005, 0.010, cr)) * (y > 1.10) * (z < 0.60) * (z > 0.42)); b.lay(0xE85A6A, ss(1.24, 1.34, y) * 0.0); b.lay(FIRE, ss(1.30, 1.37, y)); b.done()
    b = c.on('jaw'); Q, N = bone(c, b, 'jaw', 0.02); b.lay(DARK, (N[:, 1] > 0.7) * (Q[:, 1] < 0.935)); b.done(); b = c.on('tail'); bone(c, b, 'tail', 0.02); b.lay(FIRE, ss(1.06, 1.10, b.P[:, 1])); b.done()
    for l in B.LEGS: b = c.on('leg' + l); Q, N = bone(c, b, 'leg' + l, 0.025); b.lay(DARK, ss(0.05, 0.03, Q[:, 1]) * (np.abs(Q[:, 2] - P['foot' + l][2]) > 0.09)); b.done()
    b = c.on('heart'); v = b.v; b.fill(FIRE); q = np.abs(((b.u * 3 + 0.4 * np.sin(v * 7)) % 1) - 0.5); b.lay(WHITE, ss(0.22, 0.12, q)); b.lay(0x1A8AA8, ss(0.42, 0.48, q)); c.glow(b, 1.0 + 0 * v); b.done()
    b = c.on('mane'); v = b.v; b.fill(FIRE); b.lay(WHITE, ss(0.40, 0.12, v)); b.lay(0x1A9AC0, ss(0.70, 0.80, v)); c.glow(b, 1.0 - 0.3 * v); b.lay(0x16507E, np.maximum(ss(0.945, 0.98, v), ss(0.975, 0.992, np.abs(b.u * 2 - 1)))); b.done()
    b = c.on('collar'); b.fill(0xE83A4A); b.lay(0xA81E46, ss(0.7, 0.9, b.v)); b.lay(0xFFD85A, 1 - ss(0.10, 0.13, np.hypot((((b.u * 9) % 1) - 0.5) * 1.1, (b.v - 0.5) * 0.8))); b.done(); b = c.on('tag'); b.fill(0xFFC83A); b.lay(0x9A5A1E, 1 - ss(0.12, 0.16, np.abs(b.v - 0.25))); b.done()
    face.paint_eyes(c, w, 0x22D8C8, glow=0xE0FFF4, back=DARK, white=0x2A1C4C, lidc=BONE, lid2=SHADE, size=0.80); b = c.on('eye'); c.glow(b, 0.6 + 0 * b.v); b.done(); return face.shade(c, ao, (0.46, 0.38, 0.72), 0.5)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.25
VIEW = dict(at=(0, 0.72, 0.0), span=2.4)
STRIP = dict(at=(0, 0.72, 0.0), span=2.8)
