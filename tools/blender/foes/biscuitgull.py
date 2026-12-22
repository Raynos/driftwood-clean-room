"""biscuitgull.py: the Biscuit Gull: a round white thief with a bandit's stripe over its eyes, a red neckerchief off some pirate, and
the last biscuit in its beak. Origin: the middle of its body; ahead is +Z."""
import numpy as np

import face
from kit import Foe, Rig, Paint, line, tube, fin, crom, ss, unit
from mesh import Piece
from sdf import A, F, ball, limb, melt, rot, cavity

HD = A(0, 0.25, 0.33); EL, ER = A(0.105, 0.285, 0.445), A(-0.105, 0.285, 0.445)
def bones():
    b = [('root', None, (0, 0, 0)), ('neck', 'root', (0, 0.10, 0.20)), ('head', 'neck', tuple(HD)), ('jaw', 'head', (0, 0.20, 0.46)), ('tail', 'root', (0, 0.02, -0.30)), ('lidL', 'head', tuple(EL)), ('lidR', 'head', tuple(ER)), ('scarf1', 'neck', (0.10, 0.10, 0.02)), ('scarf2', 'scarf1', (0.16, 0.06, -0.14))]
    for s, n in ((1, 'L'), (-1, 'R')): b += [('w1' + n, 'root', (s * 0.15, 0.10, 0.08)), ('w2' + n, 'w1' + n, (s * 0.46, 0.10, 0.12)), ('w3' + n, 'w2' + n, (s * 0.78, 0.10, 0.06)), ('leg' + n, 'root', (s * 0.10, -0.18, -0.02)), ('foot' + n, 'leg' + n, (s * 0.10, -0.33, 0.0))]
    return b


def body(): return melt(0.09, ball((0, 0, 0.02), (0.25, 0.23, 0.31)), ball((0, -0.04, 0.12), (0.22, 0.20, 0.20)), limb([(0, 0.03, -0.18), (0, 0.04, -0.40)], [0.15, 0.06], n=4))
def head(): tuft = [limb([(x * 0.5, 0.40, 0.31), (x, 0.475 + d, 0.23), (x * 1.5, 0.485 + d, 0.10)], [0.045, 0.030, 0.004], n=6) for x, d in ((-0.085, -0.025), (0.0, 0.02), (0.085, -0.025))]; return melt(0.035, melt(0.07, ball(HD, (0.185, 0.18, 0.185)), limb([(0, 0.02, 0.14), (0, 0.16, 0.25)], [0.18, 0.15], n=4)), *tuft)
def beak(): return limb([(0, 0.225, 0.47), (0, 0.255, 0.60), (0, 0.225, 0.74), (0, 0.13, 0.775)], [0.085, 0.066, 0.045, 0.008], [0.055, 0.052, 0.045, 0.012], n=14)
def jaw(): return limb([(0, 0.175, 0.46), (0, 0.155, 0.58), (0, 0.150, 0.68)], [0.066, 0.05, 0.010], [0.026, 0.024, 0.010], n=8)


BC, BM = A(0, 0.135, 0.665), rot(8, 0, 0)
def biscuit():
    def f(P): q = (P - BC) @ BM; a = np.arctan2(q[:, 0], q[:, 2]); r = np.hypot(q[:, 0], q[:, 2]); bite = 0.062 - np.hypot(q[:, 0] - 0.135, q[:, 2] - 0.10); return np.maximum(np.maximum(r - 0.165 - 0.008 * np.cos(a * 12), np.abs(q[:, 1]) - 0.026), bite) * 0.8 - 0.006
    return F(f, BC - 0.22, BC + 0.22)


def wing(s, k):
    tips = [A(s * x, 0.10 + y, z) for x, y, z in ((0.20, 0, -0.30), (0.36, 0, -0.33), (0.50, 0, -0.33), (0.64, 0, -0.34), (0.79, 0, -0.36), (0.95, 0, -0.33), (1.09, 0, -0.23), (1.18, 0, -0.07), (1.20, 0, 0.09))]
    return fin([A(s * 0.13, 0.115, 0.13), A(s * 0.46, 0.125, 0.19), A(s * 0.78, 0.115, 0.13), A(s * 0.98, 0.105, 0.10)], tips, R=k(6, 4), sub=2, dip=0.20, bow=A(0, 0.030, 0))


def build(lod):
    sk = Rig(bones()); w = Foe('biscuitgull', sk, lod, 512); k = w.k
    w.blob('body', body(), lambda P: line(sk, P, ['tail', 'root', 'neck'], 0.10) if False else w.bone(P, 'root'), k(420, 240), 0.030, tex=1.1); w.blob('head', head(), lambda P: line(sk, P, ['neck', 'head'], 0.05), k(460, 260), 0.024, tex=1.3); w.blob('beak', beak(), 'head', k(130, 80), 0.014, tex=1.0); w.blob('jaw', jaw(), 'jaw', k(60, 40), 0.012, tex=0.8); w.blob('biscuit', biscuit(), 'jaw', k(190, 100), 0.015, sym=False, tex=1.3)
    for s, n, c in ((1, 'L', EL), (-1, 'R', ER)):
        face.eye(w, n, s, c, 0.088, (s * 0.42, 0.03, 0.9), 'head', 'lid' + n, R=(7, 5), C=(11, 8)); q = wing(s, k); J = ['w1' + n, 'w2' + n, 'w3' + n]; w.grid('wing' + n, q, line(sk, q.P * A(1, 0, 0) + A(0, 0.10, 0.08), J, 0.08) if False else wx(sk, q.P, s, J), 'wing', (230, 110), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.45, 0, 0))
        q = tube([A(s * 0.12, 0.10, 0.12), A(s * 0.46, 0.115, 0.185), A(s * 0.78, 0.11, 0.13), A(s * 1.0, 0.105, 0.10)], [0.055, 0.042, 0.030, 0.010], [0.045, 0.034, 0.024, 0.008], C=k(6, 5), R=k(8, 6), up=(0, 1, 0)); w.grid('arm' + n, q, wx(sk, q.P, s, J), 'arm', (110, 40))
        q = tube([A(s * 0.10, -0.16, -0.02), A(s * 0.10, -0.335, 0.0)], [0.026, 0.020], C=5, up=(0, 0, 1), R=2); w.grid('leg' + n, q, w.bone(q.P, 'leg' + n), 'leg', (30, 40), ink=0.7)
        q = fin([A(s * 0.085, -0.335, 0.0), A(s * 0.115, -0.335, 0.0)], [A(s * 0.02, -0.345, 0.11), A(s * 0.105, -0.345, 0.14), A(s * 0.19, -0.345, 0.10)], R=3, sub=2, dip=0.25, bow=A(0, 0.01, 0)); w.grid('foot' + n, q, w.bone(q.P, 'foot' + n), 'foot', (50, 40), ink=0, us=q.u, vs=np.linspace(0, 1, 3), mark=(0, 0.1, 0, 0))
    q = fin([A(0.08, 0.05, -0.34), A(-0.08, 0.05, -0.34)], [A(x, 0.05, z) for x, z in ((0.20, -0.56), (0.11, -0.63), (0.0, -0.65), (-0.11, -0.63), (-0.20, -0.56))], R=k(4, 3), sub=2, dip=0.14); w.grid('tail', q, w.bone(q.P, 'tail'), size=(110, 70), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.4, 0, 0))
    a = np.arange(k(14, 9)) / k(14, 9) * 2 * np.pi; T = rot(-52); C = A(0, 0.095, 0.225); q = Piece(np.array([[C + T @ A(np.sin(i) * r, y, np.cos(i) * r) for i in a] for y, r in ((0.070, 0.175), (0.0, 0.236), (-0.075, 0.232))])); w.grid('scarf', q, w.bone(q.P, 'neck'), size=(150, 40), ink=0.8)
    q = fin([A(0.13, 0.13, 0.06), A(0.13, 0.05, 0.06)], [A(0.30, 0.14, -0.22), A(0.27, 0.0, -0.26)], R=k(5, 4), sub=3, dip=0.45, bow=A(0.05, 0, 0)); w.grid('tails', q, line(sk, q.P, ['scarf1', 'scarf2'], 0.06), size=(60, 70), ink=0, us=q.u, vs=np.linspace(0, 1, q.P.shape[0]), mark=(0, 0.4, 0, 0)); w.build(300); return w


def wx(sk, P, s, J):
    x = np.asarray(P).reshape(-1, 3)[:, 0] * s; e = np.eye(len(sk.names)); a, b = ss(0.38, 0.54, x), ss(0.70, 0.86, x); return np.outer(1 - a, e[sk.index[J[0]]]) + np.outer(a * (1 - b), e[sk.index[J[1]]]) + np.outer(a * b, e[sk.index[J[2]]])


WHITE, SHADE, GREY, SLATE, INKC = 0xFFFFFF, 0xC4CCEE, 0x8E9CC8, 0x36365A, 0x1E1838


def paint(w, ao, size=2048):
    c = Paint(w, size); b = c.on('body'); P, N = c.field_of(b, 'body'); b.fill(WHITE); b.lay(SHADE, ss(-0.25, -0.6, N[:, 1])); b.lay(GREY, ss(0.52, 0.58, N[:, 1] - 0.5 * P[:, 2] + 0.05 * np.sin(P[:, 0] * 40))); sc = np.abs(((P[:, 0] * 11 + 0.5 * (np.floor(P[:, 2] * 12) % 2)) % 1) - 0.5) * 0.09; b.lay(SHADE, (1 - ss(0.004, 0.010, np.abs((P[:, 2] * 12 % 1) / 12 - sc))) * (N[:, 1] < 0.2) * (P[:, 2] < 0.14) * 0.9); b.done()
    b = c.on('head'); P, N = c.field_of(b, 'head'); d = P - HD; b.fill(WHITE); b.lay(SHADE, ss(-0.35, -0.7, N[:, 1])); st = (np.abs(d[:, 1] - 0.045 - 0.10 * np.abs(d[:, 0])) < 0.075 - 0.10 * np.maximum(0, -d[:, 2])) & (d[:, 2] > -0.17) & (d[:, 1] < 0.14); b.lay(SLATE, st * 1.0); b.lay(0xFFB0B8, (1 - ss(0.022, 0.036, np.hypot(np.abs(d[:, 0]) - 0.15, d[:, 1] + 0.075))) * (d[:, 2] > 0) * 0.9); b.lay(SLATE, ss(0.19, 0.205, d[:, 1])); b.done()
    b = c.on('beak'); P, N = c.field_of(b, 'beak'); b.fill(0xFFA82E); b.lay(0xFFD66E, ss(0.3, 0.6, N[:, 1])); b.lay(0xE06A1E, ss(-0.1, -0.5, N[:, 1])); b.lay(0xE8402E, (P[:, 2] > 0.69) * 1.0); b.lay(INKC, (1 - ss(0.007, 0.012, np.hypot(P[:, 2] - 0.56, (P[:, 1] - 0.262) * 2.0))) * (np.abs(N[:, 0]) > 0.4)); b.done(); b = c.on('jaw'); b.fill(0xF08A22); b.lay(0xC24A3A, ss(0.2, 0.5, c.field_of(b, 'jaw')[1][:, 1])); b.done()
    b = c.on('biscuit'); P, N = c.field_of(b, 'biscuit'); q = (P - BC) @ BM; r = np.hypot(q[:, 0], q[:, 2]); b.fill(0xF2B45A); b.lay(0xC87A34, ss(0.146, 0.158, r)); b.lay(0xFFDC96, ss(0.10, 0.06, np.hypot(q[:, 0] + 0.04, q[:, 2] + 0.03)) * 0.8)
    for x, z, s in ((0.05, 0.03, .024), (-0.06, 0.06, .028), (-0.02, -0.06, .024), (0.08, -0.05, .020), (-0.10, -0.03, .020), (0.0, 0.115, .022)): b.lay(0x5A2A1E, 1 - ss(s - 0.005, s, np.hypot(q[:, 0] - x, q[:, 2] - z)))
    b.done(); b = c.on('wing'); u, v = b.u, b.v; b.fill(WHITE); b.lay(0xA8B4DC, ss(0.50, 0.40, v + 0.05 * np.abs(((u * 8) % 1) - 0.5))); b.lay(SHADE, (1 - ss(0.0, 0.05, np.abs(v - 0.47 + 0.05 * np.abs(((u * 8) % 1) - 0.5)))) * 0.9); b.lay(SLATE, ss(0.60, 0.62, v) * ss(0.60, 0.64, u)); b.lay(WHITE, (1 - ss(0.05, 0.07, np.hypot((((u * 8 + 0.5) % 1) - 0.5) * 0.35, v - 0.84))) * (u > 0.62)); f = np.abs(((u * 8 + 0.5) % 1) - 0.5) * 2; b.lay(GREY, ss(0.93, 0.98, f) * ss(0.40, 0.6, v) * 0.9); b.lay(INKC, np.maximum(ss(0.955, 0.985, v), ss(0.984, 0.995, np.abs(u * 2 - 1)))); b.done()
    b = c.on('arm'); b.fill(0xA8B4DC); b.lay(WHITE, ss(0.30, 0.2, b.v)); b.done(); b = c.on('leg'); b.fill(0xFF9A2E); b.done(); b = c.on('foot'); b.fill(0xFFA83A); b.lay(0xD8601E, ss(0.86, 0.95, np.abs(((b.u * 2 + 0.5) % 1) - 0.5) * 2) * 0.8); b.lay(INKC, ss(0.90, 0.96, b.v)); b.done()
    b = c.on('tail'); b.fill(WHITE); b.lay(SLATE, ss(0.70, 0.73, b.v)); b.lay(GREY, ss(0.9, 0.97, np.abs(((b.u * 4 + 0.5) % 1) - 0.5) * 2) * 0.7); b.lay(INKC, np.maximum(ss(0.94, 0.98, b.v), ss(0.96, 0.99, np.abs(b.u * 2 - 1)))); b.done()
    for n in ('scarf', 'tails'):
        b = c.on(n); b.fill(0xE8323E); b.lay(0xA81838, ss(0.75, 0.95, b.v) * 0.8 if n == 'scarf' else ss(0.25, 0.0, b.v)); x, y = (b.u * (9 if n == 'scarf' else 2.0)) % 1 - 0.5, (b.v * (2 if n == 'scarf' else 3)) % 1 - 0.5; b.lay(0xFFF0DC, 1 - ss(0.17, 0.21, np.hypot(x, y))); b.lay(INKC, np.maximum(ss(0.94, 0.98, b.v), ss(0.94, 0.98, np.abs(b.u * 2 - 1))) if n == 'tails' else b.v * 0); b.done()
    face.paint_eyes(c, w, 0xE8982A, glow=0xFFE27A, back=SLATE, lidc=SLATE, lid2=0x22223E, size=0.66); return face.shade(c, ao, (0.50, 0.46, 0.78), 0.55)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.25
VIEW = dict(at=(0, 0.08, 0.05), span=2.6)
STRIP = dict(at=(0, 0.05, 0.05), span=3.1)
