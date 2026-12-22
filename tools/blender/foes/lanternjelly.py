"""lanternjelly.py: the Lantern Jelly: a paper lantern off some harbour feast that sank, and that a jelly moved into: brass cap and
ring, paper ribs, a flame for a heart, a frilled skirt, ribbons under it. Sleepy, kind-looking, and it stings.
Origin: the middle of the rim. Bone `sq` is a sign (see puddlejelly.py): how the bell swells and clenches."""
import numpy as np

import face
from kit import Foe, Rig, Paint, line, tube, sheet, ss, unit
from mesh import Piece
from sdf import A, F, ball, limb, melt, rot, cavity, plane

NR, NS = 4, 6
EL, ER = A(0.20, 0.20, 0.475), A(-0.20, 0.20, 0.475)
def ribbon(i): a = (i + 0.5) / NR * 2 * np.pi; return a, 0.17
def strand(i): a = i / NS * 2 * np.pi + 0.2; return a, 0.44
def bones():
    b = [('root', None, (0, 0, 0)), ('sq', 'root', (0, 0, 0)), ('bell', 'root', (0, 0.10, 0)), ('cap', 'bell', (0, 0.60, 0)), ('ring', 'cap', (0, 0.72, 0)), ('lidL', 'bell', tuple(EL)), ('lidR', 'bell', tuple(ER))]
    for i in range(NR):
        a, r = ribbon(i)
        for j in range(3): b.append((f'r{i}{j}', 'bell' if j == 0 else f'r{i}{j - 1}', (np.sin(a) * r, -0.02 - 0.26 * j, np.cos(a) * r)))
    for i in range(NS):
        a, r = strand(i)
        for j in range(2): b.append((f's{i}{j}', 'bell' if j == 0 else f's{i}{j - 1}', (np.sin(a) * r, -0.02 - 0.24 * j, np.cos(a) * r)))
    return b


def bell():
    def f(P):
        a = np.arctan2(P[:, 0], P[:, 2]); q = P * A(1, 1, 1); r = np.hypot(q[:, 0], q[:, 2]); y = q[:, 1]; rib = 0.018 * (np.abs(np.cos(y * np.pi / 0.135)) ** 0.6 - 0.6) * ss(0.58, 0.48, y) * ss(-0.02, 0.06, y); lob = 0.022 * np.cos(a * 8) * ss(0.12, -0.05, y)
        k = np.sqrt((r / 0.56) ** 2 + ((y - 0.20) / 0.42) ** 2); d = (k - 1) * 0.44 - rib - lob; hol = np.sqrt((r / 0.46) ** 2 + ((y + 0.10) / 0.24) ** 2); return np.maximum(np.maximum(d, -0.04 - y + 0.02 * np.cos(a * 8)), (1 - hol) * 0.22) * 0.8
    return F(f, A(-0.68, -0.12, -0.68), A(0.68, 0.68, 0.68))


def cap():
    d = ball((0, 0.60, 0), (0.185, 0.075, 0.185)); k = ball((0, 0.675, 0), (0.065, 0.05, 0.065)); rim = F(lambda P: np.hypot(np.hypot(P[:, 0], P[:, 2]) - 0.185, P[:, 1] - 0.575) - 0.028, A(-.25, .52, -.25), A(.25, .63, .25)); return melt(0.015, melt(0.03, d, k), rim)


def build(lod):
    sk = Rig(bones()); w = Foe('lanternjelly', sk, lod, 512); k = w.k; w.blob('bell', bell(), 'bell', k(1050, 560), 0.030, sym=False, tex=1.5, mark=(0.20, 0.0, 0.2, 0)); w.blob('cap', cap(), 'cap', k(330, 170), 0.018, sym=False, mark=(0, 0, 0, 1), tex=0.9)
    for s, n, c in ((1, 'L', EL), (-1, 'R', ER)): face.eye(w, n, s, c, 0.115, (s * 0.30, -0.05, 1), 'bell', 'lid' + n, R=(7, 5), C=(12, 8))
    a = np.linspace(0, 2 * np.pi, k(13, 9)); q = tube([A(np.sin(t) * 0.075, 0.785 - np.cos(t) * 0.075, 0) for t in a], [0.024] * len(a), C=k(6, 4), R=len(a), up=(0, 0, 1)); w.grid('hoop', q, w.bone(q.P, 'ring'), size=(40, 60), mark=(0, 0, 0, 1), ink=0.8)
    n = k(32, 16); th = np.arange(n) / n * 2 * np.pi; rows = [[A(np.sin(a) * r, y + dy * np.cos(a * 8), np.cos(a) * r) for a in th] for y, r, dy in ((0.03, 0.55, 0), (-0.04, 0.60, 0.01), (-0.13, 0.635, 0.035))]; q = Piece(np.array(rows)); w.grid('frill', q, w.bone(q.P, 'bell'), size=(300, 40), ink=0, mark=(0.12, 0.2, 0, 0))
    for i in range(NR):
        a, r = ribbon(i); o, t = A(np.sin(a), 0, np.cos(a)), A(np.cos(a), 0, -np.sin(a))
        def S_(u, v, o=o, t=t, r=r, i=i): wd = 0.105 * (1 - 0.72 * v) * (1 + 0.22 * np.sin(v * 21 + i)); e = np.abs(u * 2 - 1); return o[None] * (r + 0.05 * np.sin(u * 9 + v * 13 + i) * e)[:, None] + t[None] * ((u - 0.5) * 2 * wd)[:, None] + A(0, 1, 0)[None] * (0.02 - 0.80 * v)[:, None]
        q = sheet(S_, k(12, 8), k(5, 3)); w.grid(f'ribbon{i}', q, line(sk, q.P, [f'r{i}{j}' for j in range(3)], 0.08), 'ribbon', (50, 200), ink=0, mark=(0.10, 0.25, 0, 0))
    for i in range(NS):
        a, r = strand(i); o = A(np.sin(a), 0, np.cos(a)) * r; L = 0.62 + 0.12 * (i % 2); q = tube([o + A(0, 0.02, 0), o * 1.05 + A(0, -L * 0.5, 0), o * 1.02 + A(0, -L * 0.88, 0), o * 1.02 + A(0, -L * 0.94, 0), o * 1.02 + A(0, -L, 0)], [0.022, 0.013, 0.012, 0.034, 0.006], C=k(5, 4), R=k(9, 6), up=(0, 0, 1)); w.grid(f'strand{i}', q, line(sk, q.P, [f's{i}0', f's{i}1'], 0.08), 'strand', (24, 90), ink=0.6, mark=(0.6, 0.5, 0, 0))
    w.build(300); return w


INKC, ROSE, WINE, PALE, FIRE = 0x5A1440, 0xFF6E8E, 0xC83A7C, 0xFFD2C0, 0xFFD978


def paint(w, ao, size=2048):
    c = Paint(w, size); b = c.on('bell'); P, N = c.field_of(b, 'bell'); x, y, z = P.T; a = np.arctan2(x, z); r = np.hypot(x, z); out = (N[:, 0] * np.sin(a) + N[:, 2] * np.cos(a) > -0.15) | (y > 0.25)
    b.fill(ROSE); fl = ss(0.80, 0.25, np.abs(((a * 4 / np.pi) % 1) - 0.5) * 1.1 + np.abs(y - 0.24) * 1.7); b.lay(0xFFA070, ss(0.42, 0.18, np.abs(y - 0.25))); b.lay(FIRE, fl * ss(0.26, 0.10, np.abs(y - 0.25)) * 0.95); b.lay(WINE, ss(0.02, -0.02, y) * 0.9); b.lay(WINE, ss(0.50, 0.55, y) * 0.7)
    rb = np.abs(((y / 0.135) % 1) - 0.5); b.lay(WINE, (1 - ss(0.05, 0.10, rb)) * ss(0.02, 0.06, y) * ss(0.55, 0.5, y) * 0.75); pn = np.abs(((a * 8 / (2 * np.pi) + 0.5) % 1) - 0.5) * 2 * np.pi / 8 * r; b.lay(WINE, (1 - ss(0.007, 0.015, pn)) * out * 0.8); b.lay(PALE, (1 - ss(0.012, 0.022, np.abs(y - 0.025 + 0.02 * np.cos(a * 8)))) * out); b.lay(0x7A1E5C, ~out * 1.0)
    fr = z > 0.2; m = y - (0.105 + 0.5 * x * x); b.lay(INKC, (1 - ss(0.007, 0.013, np.abs(m))) * (np.abs(x) < 0.075) * fr); b.lay(0xFF4E78, (1 - ss(0.030, 0.048, np.hypot(np.abs(x) - 0.33, (y - 0.09) * 1.4))) * fr * 0.8); b.lay(0xFFFFFF, ss(0.972, 0.980, N @ unit(A(-0.5, 0.75, 0.42)))); c.glow(b, out * (0.16 + 0.42 * fl * ss(0.26, 0.10, np.abs(y - 0.25)))); b.done()
    b = c.on('cap'); P, N = c.field_of(b, 'cap'); cv = cavity(w.field['cap'], P, N, 0.03); b.fill(0xF0B040); b.lay(0xFFE79A, ss(0.3, 0.7, N[:, 1])); b.lay(0xA85A24, ss(-0.05, -0.5, N[:, 1])); b.lay(0x7A3A1E, ss(0.2, 0.5, cv)); b.done()
    b = c.on('hoop'); b.fill(0xF0B040); b.lay(0xA85A24, (np.abs(b.u - 0.5) < 0.2) * 0.6); b.done()
    b = c.on('frill'); b.fill(WINE); b.lay(0xFF9AB8, ss(0.3, 0.8, b.v)); b.lay(PALE, ss(0.84, 0.88, b.v)); b.lay(INKC, ss(0.965, 0.985, b.v)); c.glow(b, ss(0.8, 0.9, b.v) * 0.4); b.done()
    b = c.on('ribbon'); e = np.abs(b.u * 2 - 1); b.fill(0xFF8EB0); b.lay(WINE, (1 - ss(0.10, 0.2, e)) * 0.8); b.lay(0xFFE0D0, ss(0.66, 0.74, e)); b.lay(0xC83A7C, ss(0.3, 0.0, b.v) * 0.6); b.lay(INKC, np.maximum(ss(0.93, 0.97, e), ss(0.97, 0.99, b.v))); c.glow(b, ss(0.3, 1.0, b.v) * 0.4); b.done()
    b = c.on('strand'); b.fill(0xE85A92); b.lay(0xFFB0C0, (np.abs(((b.v * 7) % 1) - 0.5) < 0.2) * 1.0); t = ss(0.80, 0.84, b.v); b.lay(FIRE, t); b.lay(0xFFFFFF, ss(0.88, 0.92, b.v)); c.glow(b, t); b.done()
    face.paint_eyes(c, w, 0x5A3AC0, glow=0x9AE0FF, back=ROSE, lidc=0xFF8AA0, lid2=0xC83A7C, size=0.72); return face.shade(c, ao, (0.62, 0.38, 0.66), 0.6)


ATLAS = 512; ATLAS_PHONE = 512; REACH = 0.25
VIEW = dict(at=(0, 0.02, 0), span=2.4)
STRIP = dict(at=(0, 0.0, 0.05), span=2.7)
