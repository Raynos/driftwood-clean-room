"""tentacle.py: one arm of Old Hunger (V3, lane foes): a hooked club on a trunk like a mast, a row of lit suckers down the
inside, a ship's shackle it never got off, and low on it the soft pink heart the hero must burst. Shown at ten times this
size. It stands up +Y from the floor (what is under the floor is not seen, so it can rise and sink), suckers to +Z."""
import numpy as np

from kit import Foe, Rig, Paint, line, sheet, globe, tube, crom, ss, unit, cracks, crack_at
from sdf import A, F, ball, limb, melt, both, rot, cavity, carve

N, STEP = 11, 0.52; LEN = N * STEP


def bones(): return [('root', None, (0, 0, 0))] + [(f'a{i}', 'root' if i == 0 else f'a{i - 1}', (0, i * STEP, 0)) for i in range(N)] + [('sac', 'root', (0, 0.45, 0.24))]


Y = [0, 0.10, 0.25, 0.42, 0.60, 0.76, 0.86, 0.93, 1.0]; RX = [0.30, 0.27, 0.22, 0.175, 0.13, 0.095, 0.085, 0.075, 0.03]


def rad(y): return np.interp(np.asarray(y) / LEN, Y, RX)


def club():
    c = lambda t: A(0, LEN * t, 0); body = ball((0, LEN * 0.915, 0.0), (0.24, 0.46, 0.115)); tip = limb([c(0.96), A(0, LEN * 1.02, 0.04), A(0, LEN * 1.055, 0.16)], [0.13, 0.07, 0.008], n=6); neck = limb([c(0.80), c(0.87)], [0.09, 0.12], [0.085, 0.09], up=(0, 0, 1), n=3)
    hooks = both(melt(0.03, *[limb([A(0.16 + 0.05 * np.sin(i * 1.3), LEN * t, 0), A(0.29, LEN * t + 0.04, 0.05), A(0.33, LEN * t + 0.05, 0.19)], [0.055, 0.04, 0.006], n=5) for i, t in enumerate((0.855, 0.90, 0.945, 0.985))])); return melt(0.05, melt(0.10, body, tip, neck), hooks)


def shackle():
    y = LEN * 0.33; ring = F(lambda P: np.hypot(np.hypot(P[:, 0], P[:, 2]) - 0.235, (P[:, 1] - y) * 0.62) - 0.048, A(-.35, y - .2, -.35), A(.35, y + .2, .35)); fs = [ring]
    for i in range(3): p = A(0.27 + 0.015 * i, y - 0.06 - 0.115 * i, -0.02); R = rot(0, 90 * (i % 2), 0); fs.append(F(lambda P, p=p, R=R: (lambda q: np.hypot(np.hypot(q[:, 0], np.maximum(np.abs(q[:, 1]) - 0.035, 0)) - 0.045, q[:, 2]) - 0.018)((P - p) @ R), p - .12, p + .12))
    return F(lambda P: np.min([f.f(P) for f in fs], 0), np.min([f.lo for f in fs], 0), np.max([f.hi for f in fs], 0))


def spines(): return melt(0.02, *[limb([A(0, LEN * t, -float(rad(LEN * t)) * 0.7), A(0, LEN * t + 0.09, -float(rad(LEN * t)) - 0.09), A(0, LEN * t + 0.21, -float(rad(LEN * t)) - 0.12)], [0.055, 0.035, 0.005], n=4) for t in (0.10, 0.18, 0.26, 0.42, 0.50, 0.58, 0.66, 0.74)])


def build(lod):
    sk = Rig(bones()); w = Foe('tentacle', sk, lod, 512); k = w.k; J = [f'a{i}' for i in range(N)]; W = lambda P: line(sk, np.asarray(P).reshape(-1, 3) * A(0, 1, 0), J, 0.20)
    y = np.linspace(0, LEN * 0.90, 24); p = tube([A(0, q, 0) for q in y], rad(y), rad(y) * 0.92, C=k(12, 8), up=(0, 0, 1), R=k(34, 22)); w.grid('arm', p, W(p.P), size=(190, 500))
    w.blob('club', club(), W, k(620, 300), 0.022, tex=1.3); w.blob('shackle', shackle(), W, k(360, 170), 0.016, sym=False, mark=(0, 0, 0, 1), tex=0.8); w.blob('spines', spines(), W, k(240, 120), 0.018, tex=0.6)
    q = globe((0, 0.45, 0.24), (0.20, 0.23, 0.20), k(9, 6), k(14, 9), (0, 0, 1)); w.grid('heart', q, w.bone(q.P, 'sac'), size=(130, 90), mark=(1, 0.6, 0.5, 0), ink=0.8)
    for i in range(5):
        a = np.radians(90 + 72 * i); o = A(np.cos(a), np.sin(a), 0); s = A(-np.sin(a), np.cos(a), 0); c = A(0, 0.45, 0.24)
        def S_(u, v, o=o, s=s, c=c): t = 0.35 + 1.75 * v; wd = 0.125 * np.sin(np.clip(v * 0.85 + 0.15, 0, 1) * np.pi) ** 0.7; return c + (o[None] * np.sin(t)[:, None] * -1 + A(0, 0, -1)[None] * np.cos(t)[:, None]) * -A(1, 1, 1) * 0.245 * A(1, 1, -1) * A(1, 1, -1) + s[None] * ((u - 0.5) * 2 * wd)[:, None] + o[None] * (0.05 * v ** 3)[:, None]
        q = sheet(lambda u, v: S_(u, 1 - v) * A(1, 1, 1), k(6, 4), k(4, 3)); q.P[..., 2] = 0.48 - q.P[..., 2]; w.grid(f'petal{i}', q, w.bone(q.P, 'sac'), 'petal', (60, 90), mark=(0, 0.6, 0, 0), ink=0)
    # the heart stands on a neck of its own, so it is never left hanging in the air when the arm lies down
    q = tube([(0, 0.40, 0.20), (0, 0.24, 0.13), (0, 0.0, 0.10), (0, -0.55, 0.10)], [0.13, 0.085, 0.10, 0.15], C=k(9, 7), up=(0, 0, 1), R=k(8, 5)); w.grid('neck', q, w.bone(q.P, 'sac'), size=(90, 90))
    w.build(200); return w


HIDE, HIDE2, HIDE3, BELLY, BELLY2, INKC, CYAN, BONE = 0x3B45A6, 0x23266E, 0x5C74D8, 0xB9C6F4, 0x7F88D0, 0x130F33, 0x6FF4FF, 0xFFF3D6


def paint(w, ao, size=1024):
    c = Paint(w, size); b = c.on('arm'); P = b.P; a = np.abs(np.arctan2(P[:, 0], P[:, 2])) / np.pi; y = P[:, 1]; b.fill(HIDE); b.lay(HIDE2, ss(0.55, 0.85, a + 0.04 * np.sin(y * 9))); band = np.abs((y * 1.55 + 0.25 * np.cos(a * 3)) % 1 - 0.5); b.lay(HIDE3, (1 - ss(0.10, 0.14, band)) * ss(0.42, 0.5, a) * 0.6)
    be = ss(0.40, 0.37, a + 0.02 * np.sin(y * 14)); b.lay(BELLY2, be); b.lay(BELLY, ss(0.30, 0.25, a)); b.lay(INKC, 1 - ss(0.010, 0.022, np.abs(a - 0.395 + 0.02 * np.sin(y * 14))))
    r = rad(y); st = 0.62; lv = np.log(np.maximum(1.02 - y / LEN, 0.02)) / np.log(1 - 0.062); row = np.floor(lv); fy = (lv - row - 0.5) / 1.0; sx = np.arctan2(P[:, 0], P[:, 2]) * 1.0
    for s in (1, -1): d = np.hypot((sx * s - 0.36) / 0.30, (fy + 0.25 * s * 0) / 0.40); k = (P[:, 2] > 0) * 1.0; b.lay(INKC, (1 - ss(1.0, 1.08, d)) * k); b.lay(0xF4B8E0, (1 - ss(0.86, 0.92, d)) * k); b.lay(CYAN, (1 - ss(0.58, 0.64, d)) * k); b.lay(0xF2FFFF, (1 - ss(0.26, 0.32, d)) * k); c.glow(b, (1 - ss(0.58, 0.64, d)) * k * 0.8)
    del r, st; c.wound(b, crack_at(P, cracks(limb([(0, 0, 0), (0, LEN, 0)], [0.30, 0.05], n=12), [((0.2, 1.0, 0.1), (0, 1, 0)), ((-0.2, 0.6, 0), (0, 1, 0)), ((0.1, 2.2, -0.1), (0, 1, 0))], 3, n=3, step=0.12, length=9, w0=0.020))); b.done()
    b = c.on('club'); f = w.field['club']; P, Nn = c.field_of(b, 'club'); cv = cavity(f, P, Nn, 0.04); fr = Nn[:, 2]; b.fill(HIDE); b.lay(HIDE2, ss(-0.2, -0.8, fr)); b.lay(BELLY, ss(0.25, 0.4, fr)); hk = ss(0.215, 0.235, np.abs(P[:, 0])); b.lay(BONE, hk); b.lay(0xC98E9E, hk * ss(0.30, 0.24, np.abs(P[:, 0])) * 0.7)
    for yy, xx, rr in ((0.845, 0, .055), (0.885, .07, .06), (0.885, -.07, .06), (0.93, .075, .062), (0.93, -.075, .062), (0.972, 0, .055)): d = np.hypot(P[:, 0] - xx, P[:, 1] - LEN * yy) / rr; k = fr > 0.1; b.lay(INKC, (1 - ss(1.0, 1.12, d)) * k); b.lay(0xF4B8E0, (1 - ss(0.80, 0.90, d)) * k); b.lay(CYAN, (1 - ss(0.52, 0.62, d)) * k); b.lay(0xF2FFFF, (1 - ss(0.22, 0.32, d)) * k); c.glow(b, (1 - ss(0.52, 0.62, d)) * k * 0.8)
    b.lay(INKC, ss(0.30, 0.6, cv)); b.done()
    b = c.on('shackle'); P, Nn = c.field_of(b, 'shackle'); b.fill(0x8A5A4A); b.lay(0xD08A5A, ss(0.1, 0.7, Nn[:, 1])); b.lay(0x4A2A3A, ss(0.0, -0.6, Nn[:, 1])); b.lay(0x3E8A7E, ss(0.2, 0.7, np.sin(P[:, 0] * 31) * np.sin(P[:, 1] * 27 + P[:, 2] * 23)) * 0.6); b.done()
    b = c.on('spines'); P, Nn = c.field_of(b, 'spines'); h = -P[:, 2] - rad(P[:, 1]); b.fill(HIDE2); b.lay(BONE, ss(-0.01, 0.05, h)); b.done()
    b = c.on('heart'); d = unit((b.P - A(0, 0.45, 0.24)) / A(0.20, 0.23, 0.20)); b.fill(0xFF6AB6); b.lay(0xFFB2DC, ss(0.0, 0.7, d[:, 1])); b.lay(0xB82A86, ss(-0.1, -0.8, d[:, 1])); v = np.abs(((np.arctan2(d[:, 0], d[:, 1]) * 1.6 + 0.7 * np.sin(d[:, 2] * 5)) % 1) - 0.5); b.lay(0xC22C80, (1 - ss(0.04, 0.09, v)) * ss(0.98, 0.7, d[:, 2]) * 0.9); b.lay(0xFFF2FA, ss(0.84, 0.92, d @ unit(A(0.25, 0.35, 0.9)))); c.glow(b, 0.55 + 0 * v); b.done()
    b = c.on('neck'); b.fill(0x6A2A86); b.lay(0xC04AA0, ss(0.35, 0.0, b.v)); b.lay(HIDE2, ss(0.5, 0.9, b.v)); b.lay(0xF09AD0, (np.abs(((b.v * 7) % 1) - 0.5) < 0.12) * ss(0.8, 0.4, b.v) * 0.8); b.done()
    b = c.on('petal'); b.fill(0x6A2A86); b.lay(0xD868B4, ss(0.2, 0.9, b.v)); b.lay(0xFFC2E4, (1 - ss(0.05, 0.10, np.abs(b.u - 0.5))) * 0.8); b.lay(INKC, np.maximum(ss(0.93, 0.97, b.v), ss(0.90, 0.95, np.abs(b.u * 2 - 1)))); b.done(); return c


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.4
VIEW = dict(at=(0, 2.6, 0), span=6.4)
STRIP = dict(at=(0, 2.6, 1.2), span=6.4)
